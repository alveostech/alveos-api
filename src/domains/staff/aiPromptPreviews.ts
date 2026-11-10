import { answerFrom, assistantContext } from "$domains/assistant/askAssistant"
import { draftMessageRequest, proposalTool } from "$domains/creationDrafts/conversation"
import { proposeIssueFromDraftFile } from "$domains/creationDrafts/issueDrafts"
import { draftSummaryArticle } from "$domains/creationDrafts/summary"
import { writtenArticle } from "$domains/issues/createIssueArticleDraft"
import { draftIssueReply } from "$domains/issues/draftIssueReply"
import { reviewSource } from "$domains/issues/sources"
import { draftOf } from "$domains/knowledge/documentDrafts"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { CREATION_DRAFT_KIND, type CreationDraftMessage } from "$types/creationDrafts"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { type ActionResult, fail, ok } from "$utils/actionResult"
import type { Locale } from "$utils/i18n"
import { LlmUnavailableError, streamTextWithTools } from "$utils/llm"
import { currentPromptPreview } from "$utils/prompts"
import service from "$utils/service"
import { suggestSpeakers } from "$utils/transcription/speakers"

const usersService = service("users")
const issuesService = service("issues")
const departmentsService = service("departments")
const issueSourcesService = service("issueSources")
const transcriptionsService = service("transcriptions")
const knowledgeItemsService = service("knowledgeItems")
const creationDraftsService = service("creationDrafts")
const issueTypesService = service("issueTypes")

/** What a preview runs on, as the staff picks it: the fields its prompt's target needs. */
export type AiPromptPreviewInput = {
  organizationId?: number
  /** Whose view Alvy answers from: a member of `organizationId`. */
  userId?: number
  question?: string
  departmentId?: number
  issueId?: number
  sourceId?: number
  transcriptionId?: number
  itemId?: number
  draftId?: number
  /** A creation draft: a new message from the person, after the draft's own. */
  message?: string
  locale?: Locale
  /** An issue draft: the type to read the file for; the department's first by default. */
  typeId?: number
}

/** The model's answer to a preview: Markdown or JSON text, and what its writing tools were called with (nothing written). */
export type AiPromptPreviewOutput = {
  format: "markdown" | "json"
  text: string
  toolCalls: { name: string, input: unknown }[]
}

/** A preview's run: where it ran (the organization its data is in, null before one exists) and the run itself. */
type PreviewRun = { organizationId: number | null, run: () => Promise<ActionResult<AiPromptPreviewOutput>> }

const json = (value: unknown) => ok<AiPromptPreviewOutput>({ format: "json", text: JSON.stringify(value, null, 2), toolCalls: currentPromptPreview()?.toolCalls ?? [] })
const markdown = (text: string) => ok<AiPromptPreviewOutput>({ format: "markdown", text, toolCalls: currentPromptPreview()?.toolCalls ?? [] })

const missing = (field: string) => fail(400, `The preview needs ${field}`)
// the route answers 503, as for any model call that didn't answer
const unavailable = (): never => {
  throw new LlmUnavailableError("The language model didn't answer")
}

const issueRun = async(input: AiPromptPreviewInput, write: (issue: { id: number, departmentId: number, organizationId: number, authorId: number }) => Promise<ActionResult<AiPromptPreviewOutput>>) => {
  if (input.issueId === undefined) {
    return missing("issueId")
  }
  const issue = await issuesService.get(input.issueId)
  const department = issue && await departmentsService.get(issue.departmentId)
  if (!issue || !department) {
    return fail(404, `Issue ${input.issueId} not found`)
  }
  // as someone who works on it would: its assignee, else its creator
  const authorId = issue.assigneeId ?? issue.creatorId
  if (authorId === null) {
    return fail(400, "The issue has no assignee or creator to write as")
  }
  return ok<PreviewRun>({
    organizationId: department.organizationId,
    run: () => write({ id: issue.id, departmentId: issue.departmentId, organizationId: department.organizationId, authorId }),
  })
}

const creationDraft = async(input: AiPromptPreviewInput, kinds: CREATION_DRAFT_KIND[]) => {
  if (input.draftId === undefined) {
    return missing("draftId")
  }
  const draft = await creationDraftsService.get(input.draftId)
  if (!draft || !kinds.includes(draft.kind)) {
    return fail(404, `Draft ${input.draftId} not found`)
  }
  return ok(draft)
}

/**
 * How to preview `promptKey` on `input`: the organization its data is in, and the same model call the
 * production code makes, nothing saved. Run it inside `withPromptPreview`, which swaps the prompt.
 */
export const previewRun = async(promptKey: AI_PROMPT_KEY, input: AiPromptPreviewInput): Promise<ActionResult<PreviewRun>> => {
  switch (promptKey) {
    case AI_PROMPT_KEY.ASSISTANT: {
      const { organizationId, userId, question, departmentId } = input
      if (organizationId === undefined || userId === undefined || !question?.trim()) {
        return missing("organizationId, userId and question")
      }
      const user = await usersService.get(userId)
      if (!user) {
        return fail(404, `User ${userId} not found`)
      }
      return ok({
        organizationId,
        run: async() => {
          const context = await assistantContext({ user, organizationId, question: question.trim(), departmentId })
          if (context.error) {
            return context
          }
          const toolCalls = currentPromptPreview()?.toolCalls
          const answer = await answerFrom(context.data, { user, organizationId }, {
            // the tools that read run for real: listed by name, as they write nothing
            onToolCall: name => toolCalls?.push({ name, input: null }),
          })
          return markdown(answer.answer)
        },
      })
    }

    case AI_PROMPT_KEY.REPLY_DRAFT:
      return issueRun(input, async({ id, departmentId, authorId }) => {
        const reply = await draftIssueReply({ userId: authorId, departmentId, issueId: id })
        return reply.error ? reply : markdown(reply.data.body)
      })

    case AI_PROMPT_KEY.ISSUE_ARTICLE_DRAFT:
      return issueRun(input, async({ id, departmentId, organizationId, authorId }) => {
        const article = await writtenArticle(departmentId, id, organizationId, authorId)
        return article ? json(article) : unavailable()
      })

    case AI_PROMPT_KEY.SOURCE_REVIEW: {
      if (input.sourceId === undefined) {
        return missing("sourceId")
      }
      const source = await issueSourcesService.get(input.sourceId)
      const issue = source && await issuesService.get(source.issueId)
      const department = issue && await departmentsService.get(issue.departmentId)
      if (!source || !department) {
        return fail(404, `Source ${input.sourceId} not found`)
      }
      return ok({
        organizationId: department.organizationId,
        run: async() => {
          const review = await reviewSource(source, department.id)
          return review ? json(review) : unavailable()
        },
      })
    }

    case AI_PROMPT_KEY.TRANSCRIPTION_SPEAKERS: {
      if (input.transcriptionId === undefined) {
        return missing("transcriptionId")
      }
      const transcription = await transcriptionsService.get(input.transcriptionId)
      if (!transcription) {
        return fail(404, `Transcription ${input.transcriptionId} not found`)
      }
      const { lines } = transcription
      if (!lines || lines.length === 0) {
        return fail(409, "The transcription isn't done yet")
      }
      return ok({ organizationId: transcription.organizationId, run: async() => json(await suggestSpeakers(transcription, lines)) })
    }

    case AI_PROMPT_KEY.DOCUMENT_ARTICLE_DRAFT: {
      if (input.itemId === undefined) {
        return missing("itemId")
      }
      const item = await knowledgeItemsService.get(input.itemId)
      if (item?.type !== KNOWLEDGE_ITEM_TYPE.DOCUMENT || !item.s3Key || !item.mimeType) {
        return fail(404, `Document ${input.itemId} not found`)
      }
      const { s3Key, mimeType } = item
      return ok({ organizationId: item.organizationId, run: async() => json(await draftOf({ ...item, s3Key, mimeType })) })
    }

    case AI_PROMPT_KEY.ORGANIZATION_CREATION:
    case AI_PROMPT_KEY.PROJECT_CREATION: {
      const kind = promptKey === AI_PROMPT_KEY.ORGANIZATION_CREATION ? CREATION_DRAFT_KIND.ORGANIZATION : CREATION_DRAFT_KIND.PROJECT
      const found = await creationDraft(input, [kind])
      if (found.error) {
        return found
      }
      const draft = found.data
      const added: CreationDraftMessage[] = input.message?.trim() ? [{ role: "user", text: input.message.trim(), fileIds: [], at: new Date().toISOString() }] : []
      const messages = [...draft.messages, ...added]
      return ok({
        organizationId: draft.organizationId,
        run: async() => {
          const preview = { ...draft, messages }
          const request = await draftMessageRequest({ draft: preview, previous: messages.slice(0, -1) }, { locale: input.locale ?? "en" })
          // its tool lists the proposals instead of saving them, inside a preview
          const tool = proposalTool(preview, { onText: () => {}, onProposal: () => {} })
          const answer = await streamTextWithTools({ ...request, tools: [tool] }, { onText: () => {} })
          return markdown(answer.trim())
        },
      })
    }

    case AI_PROMPT_KEY.ISSUE_FROM_FILE: {
      const found = await creationDraft(input, [CREATION_DRAFT_KIND.ISSUE])
      if (found.error) {
        return found
      }
      const draft = found.data
      const [type] = input.typeId !== undefined
        ? [{ id: input.typeId }]
        : await issueTypesService.list({ where: { departmentId: draft.departmentId ?? 0, archived: false }, columns: { id: true }, limit: 1 })
      if (!type) {
        return fail(400, "The draft's department has no issue type")
      }
      return ok({
        organizationId: draft.organizationId,
        run: async() => {
          const proposal = await proposeIssueFromDraftFile({ draft, typeId: type.id })
          return proposal.error ? proposal : json(proposal.data)
        },
      })
    }

    case AI_PROMPT_KEY.CREATION_SUMMARY: {
      const found = await creationDraft(input, [CREATION_DRAFT_KIND.ORGANIZATION, CREATION_DRAFT_KIND.PROJECT])
      if (found.error) {
        return found
      }
      const draft = found.data
      const name = draft.proposal && "name" in draft.proposal && draft.proposal.name ? draft.proposal.name : draft.kind
      return ok({
        organizationId: draft.organizationId,
        run: async() => {
          const article = await draftSummaryArticle({ draft, organizationId: draft.organizationId, authorId: draft.creatorId, name, locale: input.locale ?? "en" })
          return article ? json(article) : unavailable()
        },
      })
    }
  }
}
