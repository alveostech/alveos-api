import { findIssueInDepartment, issueHandlerSchema } from "./issues"
import { SOURCE_SECURITY, findSourceView, issueSourceSchema, sourceChangeBodySchema } from "./sourceViews"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_SOURCE_STATUS, type SourceDecision } from "$types/issueSources"
import { fail, ok } from "$utils/actionResult"
import { resolveTargetDepartmentId } from "$utils/auth/securityHook"
import service from "$utils/service"

const issueSourcesService = service("issueSources")

/** Keeps the decisions on a source's proposed changes, to pick the review up later; nothing is applied. */
export const saveIssueSourceDraft = async({ departmentId, issueId, sourceId, decisions }: {
  departmentId: number
  issueId: number
  sourceId: number
  decisions: SourceDecision[]
}) => {
  const [source] = await issueSourcesService.list({ where: { id: sourceId, issueId }, limit: 1 })
  if (!source || !await findIssueInDepartment(departmentId, issueId)) {
    return fail(404, `Source ${sourceId} not found`)
  }
  if (source.status !== ISSUE_SOURCE_STATUS.TO_REVIEW) {
    return fail(409, "Only a source waiting for review keeps a draft")
  }
  await issueSourcesService.update(sourceId, { draft: decisions })
  return ok(await findSourceView(issueId, sourceId))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/save-draft",
    config: { security: SOURCE_SECURITY },
    schema: {
      tags: ["issues"],
      operationId: "saveIssueSourceDraft",
      summary: "Save the decisions on a source's proposed changes for later, without applying them",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          sourceId: { type: "number" },
          decisions: {
            type: "array",
            maxItems: 100,
            items: {
              type: "object",
              properties: { change: sourceChangeBodySchema, accepted: { type: "boolean" } },
              required: ["change", "accepted"],
              additionalProperties: false,
            },
          },
        },
        required: ["handler", "issueId", "sourceId", "decisions"],
      },
      response: {
        200: issueSourceSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId, sourceId, decisions } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Source ${sourceId} not found` })
      }
      const result = await saveIssueSourceDraft({ departmentId, issueId, sourceId, decisions: decisions as SourceDecision[] })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
