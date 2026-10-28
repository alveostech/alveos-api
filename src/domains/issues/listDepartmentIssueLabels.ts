import { asc, eq, sql } from "drizzle-orm"
import { departmentHandlerSchema } from "$domains/issueStatuses/statuses"
import { issuesTable } from "$schemas/IssuesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { USER_ROLE } from "$types/roles"
import { requireRole } from "$utils/auth/securityHook"
import { db } from "$utils/drizzle/transaction"

/** The labels already used on a department's issues, alphabetically; shared by the route and the MCP tool. */
export const listDepartmentIssueLabels = async({ departmentId }: { departmentId: number }) => {
  const label = sql<string>`unnest(${issuesTable.labels})`.as("label")
  const rows = await db()
    .selectDistinct({ label })
    .from(issuesTable)
    .where(eq(issuesTable.departmentId, departmentId))
    .orderBy(asc(sql`label`))
  return rows.map(row => row.label)
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/list-labels",
    config: { security: requireRole(USER_ROLE.DEPARTMENT_MEMBER, USER_ROLE.DEPARTMENT_ADMIN) },
    schema: {
      tags: ["issues"],
      operationId: "listDepartmentIssueLabels",
      summary: "List the labels already used on a department's issues",
      body: {
        type: "object",
        properties: {
          handler: departmentHandlerSchema,
        },
        required: ["handler"],
      },
      response: {
        200: { type: "array", items: { type: "string" } },
      },
    },
    handler: async(req, reply) => {
      return reply.send(await listDepartmentIssueLabels({ departmentId: req.body.handler.targetDepartmentId }))
    },
  })
}
