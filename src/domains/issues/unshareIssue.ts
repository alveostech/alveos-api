import { listSharedWith } from "./shares"
import { findIssueInDepartment, issueHandlerSchema, recordEvents } from "./issues"
import { issueSharedWithSchema } from "./schema"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_EVENT_KIND } from "$types/issues"
import { USER_ROLE } from "$types/roles"
import { requireRole, resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issuesService = service("issues")
const issueSharesService = service("issueShares")

/** Takes back an issue shared with someone; shared by the route and the MCP tool. */
export const unshareIssue = async({ actorId, departmentId, issueId, userId }: {
  actorId: number
  departmentId: number
  issueId: number
  userId: number
}) => {
  if (!(await findIssueInDepartment(departmentId, issueId))) {
    return fail(404, `Issue ${issueId} not found`)
  }
  const [share] = await issueSharesService.list({ where: { issueId, userId }, limit: 1 })
  if (!share) {
    return fail(404, "This issue isn't shared with this person")
  }

  await transaction(async() => {
    await issueSharesService.delete(share.id)
    await recordEvents(issueId, actorId, [{ kind: ISSUE_EVENT_KIND.UNSHARED, payload: { userId } }])
    await issuesService.update(issueId, { updateTimestamp: new Date() })
  })

  return ok({ sharedWith: await listSharedWith(issueId) })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/shares/delete",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "unshareIssue",
      summary: "Take back an issue shared with someone",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          userId: { type: "number" },
        },
        required: ["handler", "issueId", "userId"],
      },
      response: {
        200: issueSharedWithSchema,
        404: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Issue ${input.issueId} not found` })
      }
      const result = await unshareIssue({ actorId: req.user?.id ?? 0, departmentId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
