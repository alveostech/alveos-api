import type { z } from "zod"
import type { UserSchema } from "$schemas/UsersTable"
import type { SecurityNode } from "$types"
import type { AssistantActionOutcome, AssistantActionPreview } from "$types/assistant"
import type { ActionResult } from "$utils/actionResult"
import type { HandlerTarget } from "$utils/auth/securityHook"

/** Who proposes or confirms the action, in which organization; `exchangeId` is the question of a saved conversation it's proposed in. */
export type ActionContext = { user: UserSchema, organizationId: number, exchangeId?: number | null }

/**
 * Something Alvy can propose to do. `prepare` runs when it's proposed: it checks the action can be
 * done and describes it; `stored` is what's kept and what `execute` runs once it's confirmed.
 * `security` is the mirrored route's, checked against `target` both when proposed and when confirmed.
 * `revise`, for an action the person can edit before confirming: checks their edits, which replace
 * `stored` whole (already validated against the confirm route's schema), and describes them again.
 * Methods, not function properties, so every definition fits the registry's `unknown` `Stored`.
 */
export type ActionDefinition<Input extends z.ZodObject, Stored> = {
  tool: { name: string, description: string }
  input: Input
  security: SecurityNode
  prepare(ctx: ActionContext, input: z.infer<Input>): Promise<ActionResult<{ stored: Stored, preview: AssistantActionPreview }>>
  revise?(ctx: ActionContext, edits: Stored): Promise<ActionResult<{ stored: Stored, preview: AssistantActionPreview }>>
  target(ctx: ActionContext, stored: Stored): HandlerTarget
  execute(ctx: ActionContext, stored: Stored): Promise<ActionResult<AssistantActionOutcome>>
}

export const defineAction = <Input extends z.ZodObject, Stored>(definition: ActionDefinition<Input, Stored>) => definition
