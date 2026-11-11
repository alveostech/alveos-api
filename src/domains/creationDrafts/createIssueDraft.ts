import { issueDraftSecurity, toCreationDraft } from "./drafts"
import { creationDraftSchema } from "./schema"
import { departmentHandlerSchema, messageSchema } from "$domains/issueStatuses/statuses"
import { JsonSchemaFastifyInstance } from "$types"
import { CREATION_DRAFT_KIND } from "$types/creationDrafts"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const creationDraftsService = service("creationDrafts")
const departmentsService = service("departments")

/** A new issue draft in the department: its one file is analyzed to fill in the New issue form. */
export const createIssueDraft = async({ userId, departmentId }: { userId: number, departmentId: number }) => {
  const department = await departmentsService.get(departmentId)
  if (!department) {
    return fail(404, `Department ${departmentId} not found`)
  }
  const draft = await creationDraftsService.insert({
    kind: CREATION_DRAFT_KIND.ISSUE,
    creatorId: userId,
    organizationId: department.organizationId,
    departmentId,
  })
  return ok(await toCreationDraft(draft))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/issues/create",
    config: { security: issueDraftSecurity },
    schema: {
      tags: ["creationDrafts"],
      operationId: "createIssueDraft",
      summary: "Start filling in a new issue from a file",
      description: "Add its one file with `createCreationDraftFile` and `confirmCreationDraftFileUpload`, then call `analyzeIssueDraft`. "
        + "Pass the draft's id to `createIssue` as `draftId`: the file becomes the issue's first source, already processed: it isn't reviewed again.",
      body: {
        type: "object",
        properties: { handler: departmentHandlerSchema },
        required: ["handler"],
      },
      response: { 200: creationDraftSchema, 404: messageSchema },
    },
    handler: async(req, reply) => {
      const result = await createIssueDraft({ userId: req.user?.id ?? 0, departmentId: req.body.handler.targetDepartmentId })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }

      return reply.send(result.data)
    },
  })
}
