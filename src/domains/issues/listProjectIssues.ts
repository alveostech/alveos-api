import { offTriage } from "./fields"
import { ISSUES_PAGE_RESPONSE_SCHEMA, ISSUE_FILTERS_BODY_SCHEMA, SORTER_ENUM, listIssues } from "./listDepartmentIssues"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { projectHandlerSchema } from "$domains/projects/projects"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import type { StructuredFilter } from "$utils/drizzle/filters"
import type { SortableField } from "$utils/drizzle/CrudMixin"

/** A page of a project's issues, without those waiting for triage; shared by the route and the MCP tool. */
export const listProjectIssues = ({ projectId, ...input }: {
  projectId: number
  page?: number
  nItems?: number
  sorter?: SortableField<"issuesTable">
  filters?: StructuredFilter[]
}) => listIssues({ projectId, RAW: table => offTriage(table as typeof issuesTable) }, input)

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-by-project",
    config: { security: requireRole(USER_ROLE.PROJECT_MEMBER) },
    schema: {
      tags: ["issues"],
      operationId: "listProjectIssues",
      summary: "List a project's issues, across its departments",
      body: {
        type: "object",
        properties: {
          handler: projectHandlerSchema,
          page: { type: "number" },
          nItems: { type: "number" },
          sorter: { type: "string", enum: SORTER_ENUM },
          filters: ISSUE_FILTERS_BODY_SCHEMA,
        },
        required: ["handler"],
      },
      response: {
        200: ISSUES_PAGE_RESPONSE_SCHEMA,
        400: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, ...input } = req.body
      const result = await listProjectIssues({ projectId: handler.targetProjectId, ...input })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
