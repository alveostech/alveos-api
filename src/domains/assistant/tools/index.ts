import { z } from "zod"
import { ASSISTANT_ACTION_TYPE, type AssistantActionEvidence } from "$types/assistant"
import { DEPARTMENT_USER_ROLE } from "$types/departments"
import { isOrganizationAdmin } from "$utils/auth/securityHook"
import type { LlmTool } from "$utils/llm"
import { currentPromptPreview } from "$utils/prompts"
import service from "$utils/service"
import { ACTIONS, proposeAction } from "../actions"
import { type AssistantToolContext, defineTool } from "./defineTool"
import { contextTools } from "./contextTools"
import { readTools } from "./readTools"

const departmentUsersService = service("departmentUsers")

const KNOWLEDGE_ACTIONS = [ASSISTANT_ACTION_TYPE.CREATE_ARTICLE_DRAFT, ASSISTANT_ACTION_TYPE.UPDATE_ARTICLE, ASSISTANT_ACTION_TYPE.SAVE_FILE_TO_KNOWLEDGE]

/** Whether the person writes some knowledge space of the organization: only then can they confirm knowledge actions. */
const writesSomeSpace = async(userId: number, organizationId: number) => {
  if (await isOrganizationAdmin(userId, organizationId)) {
    return true
  }
  const [adminOf] = await departmentUsersService.list({
    where: { role: DEPARTMENT_USER_ROLE.ADMIN, department: { organizationId }, organizationUser: { userId, blocked: false } },
    limit: 1,
  })
  return adminOf !== undefined
}

// the actions about problems found in a file, which can say where in it
const WITH_EVIDENCE = [ASSISTANT_ACTION_TYPE.CREATE_ISSUE, ASSISTANT_ACTION_TYPE.UPDATE_ISSUE]

const evidenceInput = z.strictObject({
  fileId: z.number().int().describe("The id of the shared file it comes from"),
  at: z.number().int().min(0).nullable().optional().describe("For a recording: the second where it's said"),
  quote: z.string().trim().min(1).max(300).nullable().optional().describe("The few words of the file that justify it, exactly as written"),
}).optional().describe("Where it comes from, when it comes from a shared file")

/** The evidence as kept: only for one of the conversation's files, so the app can point at it. */
const evidenceOf = (ctx: AssistantToolContext, evidence: z.infer<typeof evidenceInput>): AssistantActionEvidence | null =>
  evidence && ctx.fileIds?.includes(evidence.fileId)
    ? { fileId: evidence.fileId, at: evidence.at ?? null, quote: evidence.quote ?? null }
    : null

/** A tool that proposes the action: it's kept for the person to confirm, and the app hears of it right away. */
const proposeTool = (ctx: AssistantToolContext, type: ASSISTANT_ACTION_TYPE) => {
  const { tool, input } = ACTIONS[type]
  return defineTool({
    ...tool,
    input: WITH_EVIDENCE.includes(type) ? input.extend({ evidence: evidenceInput }) : input,
    run: async({ evidence, ...validated }: { evidence?: z.infer<typeof evidenceInput> }) => {
      // a staff preview proposes nothing: the proposal is only listed with the preview's answer
      const preview = currentPromptPreview()
      if (preview) {
        preview.toolCalls.push({ name: tool.name, input: validated })
        return { data: { status: "PROPOSED", next: "The person sees it in the app and confirms or dismisses it" } }
      }
      const result = await proposeAction(ctx, type, validated, evidenceOf(ctx, evidence))
      if (result.error) {
        return { error: result.error.message }
      }
      ctx.onAction(result.data)
      return { data: { actionId: result.data.id, status: "PROPOSED", next: "The person sees it in the app and confirms or dismisses it" } }
    },
  })
}

/** Every tool Alvy gets for the person: look-ups, and proposals for the actions they could confirm. */
export const assistantTools = async(ctx: AssistantToolContext): Promise<LlmTool[]> => {
  const writesKnowledge = await writesSomeSpace(ctx.user.id, ctx.organizationId)
  const actions = Object.values(ASSISTANT_ACTION_TYPE).filter(type => writesKnowledge || !KNOWLEDGE_ACTIONS.includes(type))
  return [...readTools(ctx), ...contextTools(ctx), ...actions.map(type => proposeTool(ctx, type))]
}

/** The names of every tool Alvy can get, from their definitions: what a replaced system prompt may mention. */
export const assistantToolNames = () => {
  // the definitions don't use the context until a tool runs
  const ctx = {} as AssistantToolContext
  return [
    ...[...readTools(ctx), ...contextTools(ctx)].map(tool => tool.definition.name),
    ...Object.values(ACTIONS).map(action => action.tool.name),
  ]
}
