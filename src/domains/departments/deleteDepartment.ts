import { attachmentsBucket } from "$domains/issues/conversation"
import { documentsBucket } from "$domains/knowledge/items"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { JsonSchemaFastifyInstance } from "$types"
import { requireRole } from "$utils/auth/securityHook"
import { USER_ROLE } from "$types/roles"
import service from "$utils/service"
import { fail, ok } from "$utils/actionResult"

const departmentsService = service("departments")
const projectsService = service("projects")
const issueAttachmentsService = service("issueAttachments")
const knowledgeItemsService = service("knowledgeItems")

/**
 * Deletes an archived department of `organizationId` for good, with everything in it: its issues (and their
 * messages, attachments and sources), statuses, types, fields, views and knowledge, then their files in
 * storage. Only once archived, and not while it leads projects. Shared by the route and the MCP tool.
 */
export const deleteDepartment = async({ organizationId, departmentId }: { organizationId: number, departmentId: number }) => {
  // the department must belong to the organization the caller is admin of
  const department = await departmentsService.get(departmentId)
  if (!department || department.organizationId !== organizationId) {
    return fail(404, `Department ${departmentId} not found`)
  }
  if (!department.archivedAt) {
    return fail(409, "Archive the department before deleting it")
  }

  // a project's lead department is fixed: its projects go first
  const led = await projectsService.list({ where: { leadDepartmentId: departmentId }, columns: { name: true }, orderBy: { name: "asc" } })
  if (led.length > 0) {
    return fail(409, `This department leads projects: delete them first (${led.map(({ name }) => name).join(", ")})`)
  }

  // the stored files, read before their rows go with the department
  const [attachments, documents] = await Promise.all([
    issueAttachmentsService.list({ where: { issue: { departmentId } }, columns: { s3Key: true } }),
    knowledgeItemsService.list({ where: { departmentId, type: KNOWLEDGE_ITEM_TYPE.DOCUMENT }, columns: { s3Key: true } }),
  ])

  // everything in it goes with it (onDelete: "cascade")
  await departmentsService.delete(departmentId)

  // a file left behind is only logged: the department is gone either way
  const deletions = await Promise.allSettled([
    ...attachments.map(({ s3Key }) => attachmentsBucket.bucket.deleteObject(s3Key)),
    ...documents.flatMap(({ s3Key }) => (s3Key ? [documentsBucket.bucket.deleteObject(s3Key)] : [])),
  ])
  const failed = deletions.filter(({ status }) => status === "rejected").length
  if (failed > 0) {
    console.error(`Department ${departmentId} deleted, ${failed} stored files not deleted`)
  }

  return ok({ id: departmentId })
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/delete",
    config: { security: requireRole(USER_ROLE.ORGANIZATION_ADMIN) },
    schema: {
      tags: ["departments"],
      operationId: "deleteDepartment",
      summary: "Delete an archived department for good, with its issues, knowledge and memberships",
      body: {
        type: "object",
        properties: {
          handler: {
            type: "object",
            properties: {
              targetOrganizationId: { type: "number" },
            },
            required: ["targetOrganizationId"],
          },
          departmentId: { type: "number" },
        },
        required: ["handler", "departmentId"],
      },
      response: {
        200: {
          type: "object",
          properties: {
            id: { type: "number" },
          },
          required: ["id"],
          additionalProperties: false,
        },
        404: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
        409: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      const result = await deleteDepartment({ organizationId: req.body.handler.targetOrganizationId, departmentId: req.body.departmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
