import { projectDraftSecurity, toCreationDraft } from "./drafts"
import { creationDraftSchema } from "./schema"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { CREATION_DRAFT_KIND, type ProjectProposal } from "$types/creationDrafts"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const creationDraftsService = service("creationDrafts")
const departmentsService = service("departments")

/**
 * A new project draft in the department's organization, led by that department to start with: the model (or the
 * person) changes the lead only when there's a reason to, so it never has to ask for it.
 */
export const createProjectDraft = async({ userId, departmentId }: { userId: number, departmentId: number }) => {
  const department = await departmentsService.get(departmentId)
  if (!department) {
    return fail(404, `Department ${departmentId} not found`)
  }
  const proposal: ProjectProposal = { name: null, description: "", leadDepartmentId: departmentId, startDate: null, endDate: null, members: [] }
  const draft = await creationDraftsService.insert({
    kind: CREATION_DRAFT_KIND.PROJECT,
    creatorId: userId,
    organizationId: department.organizationId,
    departmentId,
    proposal,
  })
  return ok(await toCreationDraft(draft))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/projects/create",
    config: { security: projectDraftSecurity },
    schema: {
      tags: ["creationDrafts"],
      operationId: "createProjectDraft",
      summary: "Start creating a project from files and a conversation",
      body: {
        type: "object",
        properties: { handler: departmentHandlerSchema },
        required: ["handler"],
      },
      response: { 200: creationDraftSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await createProjectDraft({ userId: req.user?.id ?? 0, departmentId: req.body.handler.targetDepartmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
