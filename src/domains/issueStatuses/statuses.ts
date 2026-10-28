import type { IssueStatusSchema } from "$schemas"
import { ISSUE_STATUS_KIND } from "$types/issues"
import service from "$utils/service"

const issueStatusesService = service("issueStatuses")

/** A department's statuses, in board order. */
export const listStatuses = (departmentId: number) => issueStatusesService.list({ where: { departmentId } })

/** A department always keeps at least one Open and one Done status. */
export const hasRequiredKinds = (statuses: Pick<IssueStatusSchema, "kind">[]) =>
  statuses.some(status => status.kind === ISSUE_STATUS_KIND.OPEN)
  && statuses.some(status => status.kind === ISSUE_STATUS_KIND.DONE)

export const REQUIRED_KINDS_MESSAGE = "A department needs at least one Open and one Done status"

/** Saves `statuses`' order as their positions (0-based), touching only the rows that moved. */
export const savePositions = async(statuses: IssueStatusSchema[]) => {
  for (const [position, status] of statuses.entries()) {
    if (status.position !== position) {
      await issueStatusesService.update(status.id, { position })
    }
  }
  return statuses.map((status, position) => ({ ...status, position }))
}

export const messageSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

// read routes and write routes all target one department through `handler`
export const departmentHandlerSchema = {
  type: "object",
  properties: {
    targetDepartmentId: { type: "number" },
  },
  required: ["targetDepartmentId"],
} as const
