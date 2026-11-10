import { issueBrief } from "./issueBrief"
import { issueHandlerSchema } from "./issues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { knowledgeArticleSchema } from "$domains/knowledge/schema"
import { listedItemsWhere, toKnowledgeArticle, withAuthor } from "$domains/knowledge/items"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { USER_ROLE } from "$types/roles"
import { isAuthorized, requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { type KnowledgeSpace, readSpaceSecurity, spaceHandlerOf, writesSpace } from "$domains/knowledge/space"
import type { UserSchema } from "$schemas/UsersTable"
import { fail, ok } from "$utils/actionResult"
import { appLinks } from "$utils/appLinks"
import { LlmUnavailableError, generateJson, llmEnabled } from "$utils/llm"
import service from "$utils/service"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { promptFor } from "$utils/prompts"

const issuesService = service("issues")
const knowledgeItemsService = service("knowledgeItems")

const day = (date: Date) => date.toISOString().slice(0, 10)

// a message as a Markdown quote, every line of it
const quote = (body: string) => body.split("\n").map(line => `> ${line}`).join("\n")

/**
 * The article's Markdown, from what the issue says: the problem (its description), what was done (its
 * done checklist items), the conversation (internal notes marked), and a link back. A starting point
 * for whoever publishes it: it stays a draft until then.
 */
const articleContent = (issue: {
  id: number
  number: number
  description: string
  department: { issuePrefix: string }
  checklistItems: { text: string, doneAt: Date | null }[]
  messages: { body: string, internal: boolean, creationTimestamp: Date, author: { name: string } | null }[]
}) => {
  const sections = [`## Problem\n\n${issue.description.trim() || "_No description._"}`]

  const done = issue.checklistItems.filter(({ doneAt }) => doneAt !== null)
  if (done.length > 0) {
    sections.push(`## What was done\n\n${done.map(({ text }) => `- ${text}`).join("\n")}`)
  }

  if (issue.messages.length > 0) {
    const messages = issue.messages.map(({ body, internal, creationTimestamp, author }) =>
      `**${author?.name ?? "Former member"}** · ${day(creationTimestamp)}${internal ? " · internal note" : ""}\n\n${quote(body)}`)
    sections.push(`## Conversation\n\n${messages.join("\n\n")}`)
  }

  sections.push(`---\n\nWritten from issue [${issue.department.issuePrefix}-${issue.number}](${appLinks.issue(issue.id)}).`)
  return sections.join("\n\n")
}

/** The system prompt of an article drafted from an issue, in the code: the default the staff can replace (see `promptFor`). */
export const ARTICLE_SYSTEM_PROMPT = `You turn a solved support issue into a knowledge base article, so the next person with the same problem solves it alone.
Write a how-to in Markdown: a short intro on the problem and its symptoms, then "## Cause" (if known), "## Solution" with numbered steps, and "## Notes" for caveats.
Generalize: no customer names, no dates, no personal details, nothing from internal notes that shouldn't be shared with the whole team.
Write in the language of the issue. The title names the problem or the task, as someone would search for it. Don't add a link to the issue: it is added after.`

const ARTICLE_SCHEMA = {
  type: "object",
  properties: { title: { type: "string" }, content: { type: "string" } },
  required: ["title", "content"],
  additionalProperties: false,
}

/** Title and Markdown written by the language model; `null` when it's off or doesn't answer (the template is used). */
export const writtenArticle = async(departmentId: number, issueId: number, organizationId: number, authorId: number) => {
  const brief = llmEnabled ? await issueBrief({ departmentId, issueId }) : null
  if (!brief) {
    return null
  }
  try {
    const article = await generateJson<{ title: string, content: string }>({
      system: await promptFor(AI_PROMPT_KEY.ISSUE_ARTICLE_DRAFT, organizationId, ARTICLE_SYSTEM_PROMPT),
      prompt: `${brief.text}

Write the article.`,
      usage: { organizationId, userId: authorId, operation: AI_USAGE_OPERATION.ARTICLE_DRAFT },
    }, ARTICLE_SCHEMA)
    return article.title.trim() && article.content.trim() ? { title: article.title.trim().slice(0, 255), content: article.content.trim() } : null
  } catch (error) {
    if (error instanceof LlmUnavailableError) {
      return null
    }
    throw error
  }
}

/** Where the article goes: the issue's department space, or the space of the project the issue is in. */
export enum ARTICLE_DRAFT_SPACE {
  DEPARTMENT = "DEPARTMENT",
  PROJECT = "PROJECT",
}

/**
 * A draft article in the issue's department space or its project's (`target`), written from the issue by the
 * language model (or from a template when it's off), so solving it once helps the next time. Only for those who
 * write that space. One per issue: if there's already one, that one comes back (`created: false`), unless it's
 * in a space the author doesn't read.
 */
export const createIssueArticleDraft = async({ departmentId, issueId, author, target = ARTICLE_DRAFT_SPACE.DEPARTMENT }: {
  departmentId: number
  issueId: number
  author: UserSchema
  target?: ARTICLE_DRAFT_SPACE
}) => {
  const authorId = author.id
  const [issue] = await issuesService.list({
    where: { id: issueId, departmentId },
    columns: { id: true, number: true, title: true, description: true, projectId: true },
    with: {
      department: { columns: { organizationId: true, issuePrefix: true } },
      checklistItems: { columns: { text: true, doneAt: true }, orderBy: { creationTimestamp: "asc", id: "asc" } },
      messages: {
        columns: { body: true, internal: true, creationTimestamp: true },
        with: { author: { columns: { name: true } } },
        orderBy: { creationTimestamp: "asc", id: "asc" },
      },
    },
    limit: 1,
  })
  if (!issue?.department) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const organizationId = issue.department.organizationId

  const [existing] = await knowledgeItemsService.list({ where: { sourceIssueId: issueId, ...listedItemsWhere }, with: withAuthor, limit: 1 })
  if (existing?.content !== null && existing?.content !== undefined) {
    if (!await isAuthorized(author, readSpaceSecurity, spaceHandlerOf(existing))) {
      return fail(409, "The issue already has an article, in a knowledge space you don't read")
    }
    return ok({ article: toKnowledgeArticle({ ...existing, content: existing.content }), created: false })
  }

  if (target === ARTICLE_DRAFT_SPACE.PROJECT && issue.projectId === null) {
    return fail(400, "The issue isn't in a project")
  }
  const space: KnowledgeSpace = target === ARTICLE_DRAFT_SPACE.PROJECT
    ? { organizationId, departmentId: null, projectId: issue.projectId }
    : { organizationId, departmentId, projectId: null }
  if (!await writesSpace(author, spaceHandlerOf(space))) {
    return fail(403, "You can't write in that knowledge space")
  }

  const link = `Written from issue [${issue.department.issuePrefix}-${issue.number}](${appLinks.issue(issue.id)}).`
  const written = await writtenArticle(departmentId, issueId, organizationId, authorId)
  const content = written ? `${written.content}\n\n---\n\n${link}` : articleContent({ ...issue, department: issue.department })
  const { id } = await knowledgeItemsService.insert({
    ...space,
    folderId: null,
    type: KNOWLEDGE_ITEM_TYPE.ARTICLE,
    title: written?.title ?? issue.title,
    authorId,
    content,
    isDraft: true,
    sourceIssueId: issueId,
  })
  const article = await knowledgeItemsService.getOrFail(id, { with: withAuthor })
  return ok({ article: toKnowledgeArticle({ ...article, content }), created: true })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/article-draft",
    // those who may write the space it goes in: department admins, or the project's members (checked in the function)
    config: { security: requireRole(USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "createIssueArticleDraft",
      summary: "Write a draft knowledge article from an issue (its problem, what was done, the conversation), in its department's or its project's space",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          // the department's space when omitted
          space: { type: "string", enum: [ARTICLE_DRAFT_SPACE.DEPARTMENT, ARTICLE_DRAFT_SPACE.PROJECT] },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            article: knowledgeArticleSchema,
            // false: the issue already had an article, which comes back instead
            created: { type: "boolean" },
          },
          required: ["article", "created"],
        },
        400: messageSchema,
        403: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const departmentId = await resolveTargetDepartmentId(req.body.handler)
      if (!departmentId || !req.user) {
        return reply.status(404).send({ message: `Issue ${req.body.issueId} not found` })
      }
      const result = await createIssueArticleDraft({ departmentId, issueId: req.body.issueId, author: req.user, target: req.body.space })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
