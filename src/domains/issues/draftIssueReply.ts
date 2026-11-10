import { issueBrief } from "./issueBrief"
import { issueHandlerSchema } from "./issues"
import { listIssueRelatedKnowledge } from "./listIssueRelatedKnowledge"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { USER_ROLE } from "$types/roles"
import { fail, ok } from "$utils/actionResult"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { LlmUnavailableError, creditsExhaustedSchema, generateText, llmRefusal } from "$utils/llm"
import service from "$utils/service"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { promptFor } from "$utils/prompts"

const usersService = service("users")

/** The reply drafts' system prompt in the code: the default the staff can replace (see `promptFor`). */
export const REPLY_DRAFT_SYSTEM_PROMPT = `You draft replies for a support team. Write the next message the team sends on the issue, as the person named in the prompt.
- Reply to what the conversation needs now: answer the latest open question, confirm next steps, or ask for what is missing.
- Use the knowledge base passages when they answer the question; never invent procedures, dates or promises that aren't in the issue or the passages.
- Internal notes are context for you: never quote them or reveal their content to the requester.
- Write in the language of the conversation (or of the issue when there is none), short and friendly, in Markdown, no subject line, signed with the person's first name.
- If an "Instructions" section is present, follow it.
Answer with the message only.`

type DraftIssueReplyInput = { userId: number, departmentId: number, issueId: number, instructions?: string }

/** A reply to the issue's requester drafted by the language model, for the team to edit and send. */
export const draftIssueReply = async({ userId, departmentId, issueId, instructions }: DraftIssueReplyInput) => {
  const [brief, related, author] = await Promise.all([
    issueBrief({ departmentId, issueId }),
    listIssueRelatedKnowledge({ departmentId, issueId, userId }),
    usersService.getOrFail(userId),
  ])
  if (!brief) {
    return fail(404, `Issue ${issueId} not found`)
  }

  const passages = (related.data?.items ?? []).flatMap(item =>
    item.snippets.map(snippet => `### ${item.title}${snippet.headingPath ? ` › ${snippet.headingPath}` : ""}\n${snippet.text}`))
  const prompt = [
    brief.text,
    passages.length > 0 ? `# Knowledge base passages\n\n${passages.join("\n\n")}` : null,
    instructions?.trim() ? `# Instructions\n${instructions.trim()}` : null,
    `Draft the next reply, written by ${author.name}.`,
  ].filter(Boolean).join("\n\n")

  const body = await generateText({
    system: await promptFor(AI_PROMPT_KEY.REPLY_DRAFT, brief.issue.department.organizationId, REPLY_DRAFT_SYSTEM_PROMPT),
    prompt,
    usage: { organizationId: brief.issue.department.organizationId, userId, operation: AI_USAGE_OPERATION.REPLY_DRAFT },
    maxTokens: 4000,
  })
  return ok({ body: body.trim() })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/reply-draft",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN, USER_ROLE.PROJECT_ISSUE) },
    schema: {
      tags: ["issues"],
      operationId: "draftIssueReply",
      summary: "Draft a reply to the issue's requester with the language model",
      description: "Nothing is sent: the body goes in the composer, to edit and post with `postIssueMessage`.",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          // e.g. "ask for the serial number", "more formal"
          instructions: { type: "string", maxLength: 1000 },
        },
        required: ["handler", "issueId"],
      },
      response: {
        200: {
          type: "object",
          properties: { body: { type: "string" } },
          required: ["body"],
        },
        404: messageSchema,
        402: creditsExhaustedSchema,
        503: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId, instructions } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${issueId} not found` })
      }
      let result: Awaited<ReturnType<typeof draftIssueReply>>
      try {
        result = await draftIssueReply({ userId: req.user?.id ?? 0, departmentId, issueId, instructions })
      } catch (error) {
        if (error instanceof LlmUnavailableError) {
          const { status, body } = llmRefusal(error)
          return reply.status(status).send(body)
        }
        throw error
      }
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
