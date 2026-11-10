import { MAX_DRAFT_MESSAGES, findDraft, missingFields, toCreationDraft } from "./drafts"
import { draftFilesForModel } from "./files"
import { normalizeOrganizationProposal, normalizeProjectProposal, readOrganizationProposal, readProjectProposal } from "./proposals"
import { ORGANIZATION_SYSTEM_PROMPT, PROJECT_SYSTEM_PROMPT, conversationText, systemPrompt } from "./prompts"
import { ORGANIZATION_PROPOSAL_SCHEMA, PROJECT_PROPOSAL_SCHEMA } from "./schema"
import type { CreationDraftSchema } from "$schemas/CreationDraftsTable"
import type { UserSchema } from "$schemas/UsersTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { CREATION_DRAFT_KIND, type CreationDraftMessage, type CreationDraftProposal, type OrganizationProposal, type ProjectProposal } from "$types/creationDrafts"
import { fail, ok } from "$utils/actionResult"
import type { Locale } from "$utils/i18n"
import { type LlmTool, streamTextWithTools } from "$utils/llm"
import service from "$utils/service"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { currentPromptPreview, promptFor } from "$utils/prompts"

const creationDraftsService = service("creationDrafts")
const creationDraftFilesService = service("creationDraftFiles")
const departmentsService = service("departments")
const organizationUsersService = service("organizationUsers")

// listed to the model for a project draft: enough for any organization of the MVP
const MAX_LISTED_PEOPLE = 500

export type DraftMessageInput = { user: UserSchema | null, draftId: number, text: string, fileIds: number[], locale: Locale }

/** What the stream tells as the model works: its answer piece by piece, and the proposal each time it changes. */
export type DraftMessageListeners = {
  onText: (text: string) => void
  onProposal: (update: { organizationProposal: OrganizationProposal | null, projectProposal: ProjectProposal | null, missing: string[] }) => void
}

/**
 * Checks a new message can be sent (the person's OPEN draft, under the message limit, files of the draft
 * already uploaded) and saves it, before anything is streamed: refusals are plain 4xx answers.
 */
export const startDraftMessage = async({ user, draftId, text, fileIds }: DraftMessageInput) => {
  const found = await findDraft(user, draftId)
  if (found.error) {
    return fail(found.error.status, found.error.message)
  }
  const draft = found.data
  if (draft.kind === CREATION_DRAFT_KIND.ISSUE) {
    return fail(400, "An issue draft has no conversation: analyze its file instead")
  }
  if (draft.messages.filter(({ role }) => role === "user").length >= MAX_DRAFT_MESSAGES) {
    return fail(400, `A draft takes at most ${MAX_DRAFT_MESSAGES} messages`)
  }
  if (!text.trim() && fileIds.length === 0) {
    return fail(400, "A message needs text or files")
  }
  const files = fileIds.length === 0 ? [] : await creationDraftFilesService.list({ where: { id: { in: fileIds }, draftId }, columns: { id: true, status: true } })
  if (files.length !== new Set(fileIds).size || files.some(({ status }) => status === ASSISTANT_FILE_STATUS.PENDING)) {
    return fail(400, "Every file must belong to the draft and be uploaded")
  }

  const message: CreationDraftMessage = { role: "user", text: text.trim(), fileIds: [...new Set(fileIds)], at: new Date().toISOString() }
  await creationDraftsService.update(draftId, { messages: [...draft.messages, message] })
  return ok({ draft: { ...draft, messages: [...draft.messages, message] }, previous: draft.messages })
}

/** The organization's departments and people, by id, for the model to pick a project's lead and members among. */
const organizationContext = async(organizationId: number) => {
  const [departments, members] = await Promise.all([
    departmentsService.list({ where: { organizationId }, columns: { id: true, name: true }, orderBy: { name: "asc" } }),
    organizationUsersService.list({
      where: { organizationId, blocked: false },
      columns: { role: true },
      with: {
        user: { columns: { id: true, name: true, email: true } },
        departmentUsers: { columns: { role: true }, with: { department: { columns: { name: true } } } },
      },
      limit: MAX_LISTED_PEOPLE,
    }),
  ])
  const people = members.flatMap(({ user, departmentUsers }) => user
    ? [`- userId ${user.id}: ${user.name} <${user.email}>${departmentUsers.length > 0 ? `, in ${departmentUsers.map(({ department, role }) => `${department?.name ?? "?"} (${role})`).join(", ")}` : ""}`]
    : [])
  return `# The organization's departments\n${departments.map(({ id, name }) => `- id ${id}: ${name}`).join("\n") || "(none)"}\n\n# The organization's people\n${people.join("\n") || "(none)"}`
}

/**
 * The proposal tool: each call updates the proposal (a field left out keeps its value), made consistent,
 * saved at once and streamed. An input that isn't an object goes back to the model as an error, to call again.
 */
export const proposalTool = (draft: CreationDraftSchema, listeners: DraftMessageListeners): LlmTool => {
  const organization = draft.kind === CREATION_DRAFT_KIND.ORGANIZATION
  // the proposal as the last call left it: a later call in the same answer builds on it
  let current = draft.proposal
  return {
    definition: {
      name: "update_proposal",
      description: `Update the proposal of the ${organization ? "organization" : "project"} being created with what you know now. Fields left out keep their value; a list replaces the whole list.`,
      // as written: the SDK's type wants mutable arrays
      input_schema: (organization ? ORGANIZATION_PROPOSAL_SCHEMA : PROJECT_PROPOSAL_SCHEMA) as unknown as LlmTool["definition"]["input_schema"],
    },
    run: async input => {
      const read = organization
        ? readOrganizationProposal(input, current as OrganizationProposal | null)
        : readProjectProposal(input, current as ProjectProposal | null)
      if (!read) {
        return { content: "The proposal must be an object with the schema's fields. Call update_proposal again.", isError: true }
      }
      const proposal: CreationDraftProposal = organization
        ? normalizeOrganizationProposal(read as OrganizationProposal)
        : await normalizeProjectProposal(read as ProjectProposal, draft.organizationId ?? 0)
      current = proposal
      // a staff preview saves nothing: the proposal is only listed with the preview's answer
      const preview = currentPromptPreview()
      if (preview) {
        preview.toolCalls.push({ name: "update_proposal", input: proposal })
        return { content: "Saved." }
      }
      await creationDraftsService.update(draft.id, { proposal })
      const missing = missingFields({ kind: draft.kind, proposal })
      listeners.onProposal({
        organizationProposal: organization ? proposal as OrganizationProposal : null,
        projectProposal: organization ? null : proposal as ProjectProposal,
        missing,
      })
      return { content: missing.length > 0 ? `Saved. Still missing: ${missing.join(", ")}` : "Saved. Nothing required is missing." }
    },
  }
}

/**
 * The model's answer to the message `startDraftMessage` saved: it reads the files and the conversation,
 * updates the proposal through its tool, and answers; the answer is saved with the conversation. Resolves
 * to the draft as it is after. Stopped by `signal` (the person left): the answer is then not saved.
 */
export const answerDraftMessage = async(
  { draft, previous }: { draft: CreationDraftSchema, previous: CreationDraftMessage[] },
  { locale }: Pick<DraftMessageInput, "locale">,
  listeners: DraftMessageListeners,
  signal?: AbortSignal,
) => {
  const answer = await streamTextWithTools({
    ...await draftMessageRequest({ draft, previous }, { locale }),
    tools: [proposalTool(draft, listeners)],
  }, { onText: listeners.onText }, signal)

  // read again: the tool may have changed the proposal meanwhile
  const current = await creationDraftsService.getOrFail(draft.id)
  const reply: CreationDraftMessage = { role: "assistant", text: answer.trim(), fileIds: [], at: new Date().toISOString() }
  await creationDraftsService.update(draft.id, { messages: [...current.messages, reply] })
  return toCreationDraft({ ...current, messages: [...current.messages, reply] })
}

/** The model's request for the draft's last message, without its tool: what it reads, nothing saved. */
export const draftMessageRequest = async(
  { draft, previous }: { draft: CreationDraftSchema, previous: CreationDraftMessage[] },
  { locale }: Pick<DraftMessageInput, "locale">,
) => {
  const organization = draft.kind === CREATION_DRAFT_KIND.ORGANIZATION
  const message = draft.messages.at(-1)
  const files = await draftFilesForModel(draft.id)
  const context = organization ? "" : `${await organizationContext(draft.organizationId ?? 0)}\n\n`

  return {
    system: systemPrompt(
      organization
        ? await promptFor(AI_PROMPT_KEY.ORGANIZATION_CREATION, null, ORGANIZATION_SYSTEM_PROMPT)
        : await promptFor(AI_PROMPT_KEY.PROJECT_CREATION, draft.organizationId, PROJECT_SYSTEM_PROMPT),
      locale,
    ),
    prompt: `# Files\n\n${files.text || "(none yet)"}\n\n${context}# Current proposal\n\n${JSON.stringify(draft.proposal)}\n\n`
      + `# Conversation so far\n\n${conversationText(previous)}\n\n# The person's new message${message?.fileIds.length ? ` (shared files ${message.fileIds.join(", ")})` : ""}\n\n${message?.text || "(no text: only files)"}`,
    images: files.images,
    usage: { organizationId: draft.organizationId, creationDraftId: draft.id, userId: draft.creatorId, operation: AI_USAGE_OPERATION.CREATION_DRAFT },
  }
}
