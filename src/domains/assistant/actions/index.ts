import type { z } from "zod"
import { withIssueOrigin } from "$domains/issues/originContext"
import { ASSISTANT_ACTION_STATUS, ASSISTANT_ACTION_TYPE, type AssistantActionEvidence } from "$types/assistant"
import { ISSUE_ORIGIN } from "$types/issues"
import { fail, ok } from "$utils/actionResult"
import { archivedDepartmentError, isAuthorized, isInArchivedDepartment } from "$utils/auth/securityHook"
import service from "$utils/service"
import type { ActionContext, ActionDefinition } from "./defineAction"
import { createIssueAction, updateIssueAction } from "./issueActions"
import { createArticleDraftAction, saveFileToKnowledgeAction, updateArticleAction } from "./knowledgeActions"
import { toActionView } from "./view"

const assistantActionsService = service("assistantActions")

export const ACTIONS: Record<ASSISTANT_ACTION_TYPE, ActionDefinition<z.ZodObject, unknown>> = {
  [ASSISTANT_ACTION_TYPE.CREATE_ISSUE]: createIssueAction,
  [ASSISTANT_ACTION_TYPE.UPDATE_ISSUE]: updateIssueAction,
  [ASSISTANT_ACTION_TYPE.CREATE_ARTICLE_DRAFT]: createArticleDraftAction,
  [ASSISTANT_ACTION_TYPE.UPDATE_ARTICLE]: updateArticleAction,
  [ASSISTANT_ACTION_TYPE.SAVE_FILE_TO_KNOWLEDGE]: saveFileToKnowledgeAction,
}

// the same refusal for a row that doesn't exist and one the person can't act on: existence stays hidden
const NOT_ALLOWED = "Not possible: it wasn't found, or the person doesn't have the permissions for it"

/**
 * Keeps what Alvy proposes to do, once it's checked it can be done by the person: nothing happens
 * until they confirm it. `input` is the tool's, already validated against the action's schema;
 * `evidence` what it draws on, when Alvy tells.
 */
export const proposeAction = async(ctx: ActionContext, type: ASSISTANT_ACTION_TYPE, input: unknown, evidence: AssistantActionEvidence | null = null) => {
  const action = ACTIONS[type]
  const prepared = await action.prepare(ctx, input as z.infer<z.ZodObject>)
  if (prepared.error) {
    return prepared
  }
  const { stored, preview } = prepared.data
  if (!await isAuthorized(ctx.user, action.security, action.target(ctx, stored))) {
    return fail(403, NOT_ALLOWED)
  }
  // every action changes something: none in an archived department
  if (await isInArchivedDepartment(action.target(ctx, stored))) {
    return fail(409, archivedDepartmentError)
  }
  const row = await assistantActionsService.insert({
    organizationId: ctx.organizationId,
    userId: ctx.user.id,
    type,
    // every action's `Stored` is a plain object
    input: stored as Record<string, unknown>,
    preview,
    exchangeId: ctx.exchangeId ?? null,
    evidence,
  })
  return ok(toActionView(row))
}

const findProposed = async({ user, organizationId }: ActionContext, actionId: number) => {
  const [row] = await assistantActionsService.list({ where: { id: actionId, userId: user.id, organizationId }, limit: 1 })
  if (!row) {
    return fail(404, `Action ${actionId} not found`)
  }
  if (row.status !== ASSISTANT_ACTION_STATUS.PROPOSED) {
    return fail(409, "The action was already confirmed or dismissed")
  }
  return ok(row)
}

/**
 * Does what the person confirmed, as they are now: permissions are checked again, since they may
 * have changed since it was proposed. A refusal is kept on the action (FAILED), not thrown.
 * With `edits` (for an action with `revise`), it does the edited action instead and keeps it as
 * proposed: a refusal is returned and the action stays PROPOSED, for the person to fix their edits.
 */
export const confirmAction = async(ctx: ActionContext, actionId: number, edits?: unknown) => {
  const found = await findProposed(ctx, actionId)
  if (found.error) {
    return found
  }
  const row = found.data
  const action = ACTIONS[row.type]
  let input = row.input
  let preview = row.preview
  if (edits !== undefined) {
    if (!action.revise) {
      return fail(400, "This action can't be edited")
    }
    const revised = await action.revise(ctx, edits)
    if (revised.error) {
      return revised
    }
    // every action's `Stored` is a plain object
    input = revised.data.stored as Record<string, unknown>
    preview = revised.data.preview
  }
  const target = action.target(ctx, input)
  const result = !await isAuthorized(ctx.user, action.security, target)
    ? fail(403, NOT_ALLOWED)
    : await isInArchivedDepartment(target)
      ? fail(409, archivedDepartmentError)
      // what it writes on an issue is marked as made by Alvy
      : await withIssueOrigin(ISSUE_ORIGIN.ALVY, () => action.execute(ctx, input))
  if (result.error && edits !== undefined) {
    return result
  }
  await assistantActionsService.update(actionId, result.error
    ? { status: ASSISTANT_ACTION_STATUS.FAILED, error: result.error.message, resolvedTimestamp: new Date() }
    : { status: ASSISTANT_ACTION_STATUS.DONE, outcome: result.data, input, preview, resolvedTimestamp: new Date() })
  return ok(toActionView(await assistantActionsService.getOrFail(actionId)))
}

export const dismissAction = async(ctx: ActionContext, actionId: number) => {
  const found = await findProposed(ctx, actionId)
  if (found.error) {
    return found
  }
  await assistantActionsService.update(actionId, { status: ASSISTANT_ACTION_STATUS.DISMISSED, resolvedTimestamp: new Date() })
  return ok(toActionView(await assistantActionsService.getOrFail(actionId)))
}

// a conversation rarely proposes more; the app sends the ids of the ones it shows
export const MAX_CONVERSATION_ACTIONS = 50

/** How the actions proposed earlier in the conversation stand, for follow-ups ("now assign it to…"). */
export const conversationActionsSection = async({ user, organizationId }: ActionContext, actionIds: number[]) => {
  if (actionIds.length === 0) {
    return null
  }
  const rows = await assistantActionsService.list({ where: { id: { in: actionIds }, userId: user.id, organizationId }, orderBy: { id: "asc" } })
  const lines = rows.map(({ id, type, status, preview, outcome, error }) => [
    `- #${id} ${type} "${preview.key ?? preview.title ?? preview.fileName ?? ""}": ${status}`,
    outcome?.kind === "issue" ? `, it's ${outcome.key}` : null,
    outcome?.kind === "knowledgeItem" ? `, knowledge item ${outcome.itemId}` : null,
    error ? ` (${error})` : null,
  ].filter(Boolean).join(""))
  return lines.length > 0 ? `# Actions you proposed earlier in this conversation\n${lines.join("\n")}` : null
}
