import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { createIssue } from "./createIssue"
import { createIssueChecklistItem } from "./createIssueChecklistItem"
import { findIssueInDepartment, issueHandlerSchema, toListItem } from "./issues"
import { postIssueMessage } from "./postIssueMessage"
import { setIssueFieldValue } from "./setIssueFieldValue"
import { withIssueSource } from "./sourceContext"
import { SOURCE_SECURITY, findSourceView, issueSourceSchema, sourceChangeBodySchema } from "./sourceViews"
import { updateIssue } from "./updateIssue"
import { messageSchema } from "$domains/issueStatuses/statuses"
import { issueSourcesTable } from "$schemas/IssueSourcesTable"
import { JsonSchemaFastifyInstance } from "$types"
import { ISSUE_PRIORITY } from "$types/issues"
import { ISSUE_SOURCE_STATUS, type SourceChange } from "$types/issueSources"
import { type ActionError, fail, ok } from "$utils/actionResult"
import { resolveTargetDepartmentId } from "$utils/auth/securityHook"
import { db, transaction } from "$utils/drizzle/transaction"

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** The changes a reviewer accepted, maybe edited: checked here, since the body only checks `id` and `kind`. */
const changesZod = z.array(z.discriminatedUnion("kind", [
  z.object({ id: z.number(), kind: z.literal("note"), body: z.string().trim().min(1).max(20000) }),
  z.object({
    id: z.number(),
    kind: z.literal("field"),
    fieldId: z.number(),
    name: z.string(),
    from: z.string().nullable(),
    value: z.string().max(5000),
    optionIds: z.array(z.number()).max(100),
  }),
  z.object({
    id: z.number(),
    kind: z.literal("checklistItem"),
    text: z.string().trim().min(1).max(500),
    assigneeId: z.number().nullable(),
    due: date.nullable(),
    reminder: z.boolean().default(false),
  }),
  z.object({ id: z.number(), kind: z.literal("status"), statusId: z.number() }),
  z.object({ id: z.number(), kind: z.literal("assignee"), assigneeId: z.number() }),
  z.object({ id: z.number(), kind: z.literal("priority"), priority: z.enum(ISSUE_PRIORITY) }),
  z.object({ id: z.number(), kind: z.literal("newIssue"), title: z.string().trim().min(1).max(255) }),
])).max(100)

/** A change the issue refused: the whole application rolls back with it. */
class RefusedChange extends Error {
  constructor(readonly error: ActionError) {
    super(error.message)
  }
}

/** The action's data, or a refusal that rolls the transaction back. */
const orRefuse = <T>(result: { data?: T, error?: ActionError }) => {
  if (result.error) {
    throw new RefusedChange(result.error)
  }
  return result.data as T
}

/**
 * Applies the changes a reviewer accepted from a source's review, all or none, each logged as coming
 * from the source; the source becomes PROCESSED with them. Changes rejected are simply left out.
 */
export const applyIssueSource = async({ actorId, departmentId, issueId, sourceId, changes: rawChanges }: {
  actorId: number
  departmentId: number
  issueId: number
  sourceId: number
  changes: unknown[]
}) => {
  const parsed = changesZod.safeParse(rawChanges)
  if (!parsed.success) {
    return fail(400, `Invalid changes: ${z.prettifyError(parsed.error)}`)
  }
  const changes = parsed.data as SourceChange[]
  const issue = await findIssueInDepartment(departmentId, issueId)
  const source = await findSourceView(issueId, sourceId)
  if (!issue || !source) {
    return fail(404, `Source ${sourceId} not found`)
  }

  const scope = { actorId, departmentId, issueId }
  try {
    await transaction(() => withIssueSource(sourceId, async() => {
      // claimed first: a second application waits for this one, then finds it PROCESSED
      const [claimed] = await db().update(issueSourcesTable)
        .set({ status: ISSUE_SOURCE_STATUS.PROCESSED, appliedChanges: changes, draft: null, processedById: actorId, processedTimestamp: new Date() })
        .where(and(eq(issueSourcesTable.id, sourceId), eq(issueSourcesTable.status, ISSUE_SOURCE_STATUS.TO_REVIEW)))
        .returning({ id: issueSourcesTable.id })
      if (!claimed) {
        throw new RefusedChange({ status: 409, message: "The source isn't waiting for review: it was applied already, or isn't reviewed yet" })
      }

      // status, assignee and priority go in one update, as a person editing the issue would
      const properties: { statusId?: number, assigneeId?: number, priority?: ISSUE_PRIORITY } = {}
      for (const change of changes) {
        switch (change.kind) {
          case "note":
            orRefuse(await postIssueMessage({ authorId: actorId, departmentId, issueId, body: change.body, internal: true }))
            break
          case "field":
            orRefuse(await setIssueFieldValue({ ...scope, fieldId: change.fieldId, ...change.optionIds.length > 0 ? { optionIds: change.optionIds } : { value: change.value } }))
            break
          case "checklistItem":
            orRefuse(await createIssueChecklistItem({
              ...scope,
              text: change.text,
              assigneeId: change.assigneeId,
              due: change.due,
              reminder: change.due !== null && change.reminder,
            }))
            break
          case "status":
            properties.statusId = change.statusId
            break
          case "assignee":
            properties.assigneeId = change.assigneeId
            break
          case "priority":
            properties.priority = change.priority
            break
          case "newIssue":
            orRefuse(await createIssue({
              actorId,
              departmentId,
              title: change.title,
              description: `Found in "${source.fileName}", a source of ${toListItem(issue).key}.`,
              typeId: issue.typeId,
              priority: issue.priority,
            }))
            break
        }
      }
      if (Object.keys(properties).length > 0) {
        orRefuse(await updateIssue({ ...scope, ...properties }))
      }
    }))
  } catch (error) {
    if (error instanceof RefusedChange) {
      return fail(error.error.status, error.error.message)
    }
    throw error
  }

  return ok(await findSourceView(issueId, sourceId))
}

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/sources/apply",
    config: { security: SOURCE_SECURITY },
    schema: {
      tags: ["issues"],
      operationId: "applyIssueSource",
      summary: "Apply the changes accepted from a source's review, all or none",
      description: "Send only the accepted changes, as edited. Each is logged as coming from the source (`sourceId` on the events and notes). "
        + "If the issue refuses one (e.g. a person no longer in the department), nothing is applied and the answer says why.",
      body: {
        type: "object",
        properties: {
          handler: issueHandlerSchema,
          issueId: { type: "number" },
          sourceId: { type: "number" },
          changes: { type: "array", maxItems: 100, items: sourceChangeBodySchema },
        },
        required: ["handler", "issueId", "sourceId", "changes"],
      },
      response: {
        200: issueSourceSchema,
        400: messageSchema,
        403: messageSchema,
        404: messageSchema,
        409: messageSchema,
      },
    },
    handler: async(req, reply) => {
      const { handler, issueId, sourceId, changes } = req.body
      // the security hook already resolved it to grant the department's roles
      const departmentId = await resolveTargetDepartmentId(handler)
      if (!departmentId) {
        return reply.status(404).send({ message: `Source ${sourceId} not found` })
      }
      const result = await applyIssueSource({ actorId: req.user?.id ?? 0, departmentId, issueId, sourceId, changes })
      if (result.error) {
        return reply.status(result.error.status).send({ message: result.error.message })
      }
      return reply.send(result.data)
    },
  })
}
