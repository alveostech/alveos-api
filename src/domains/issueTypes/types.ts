import { ISSUE_TYPE_COLOR } from "$types/issues"
import service from "$utils/service"

const issueTypesService = service("issueTypes")

/** A department's issue types, archived ones included, in the order its admins set. */
export const listTypes = (departmentId: number) => issueTypesService.list({ where: { departmentId } })

export const ONE_REQUESTER_MESSAGE = "Only one issue type per department can have a requester"

export const colorSchema = {
  type: "string",
  enum: [
    ISSUE_TYPE_COLOR.ZINC,
    ISSUE_TYPE_COLOR.RED,
    ISSUE_TYPE_COLOR.ORANGE,
    ISSUE_TYPE_COLOR.AMBER,
    ISSUE_TYPE_COLOR.GREEN,
    ISSUE_TYPE_COLOR.CYAN,
    ISSUE_TYPE_COLOR.BLUE,
    ISSUE_TYPE_COLOR.VIOLET,
  ],
} as const

const slaTargetBodySchema = {
  type: "object",
  properties: {
    firstResponseHours: { type: "number", exclusiveMinimum: 0 },
    resolutionHours: { type: "number", exclusiveMinimum: 0 },
  },
  required: ["firstResponseHours", "resolutionHours"],
  additionalProperties: false,
} as const

// every priority, always: the targets are saved as a whole
export const slaTargetsBodySchema = {
  type: "object",
  properties: {
    URGENT: slaTargetBodySchema,
    HIGH: slaTargetBodySchema,
    MEDIUM: slaTargetBodySchema,
    LOW: slaTargetBodySchema,
  },
  required: ["URGENT", "HIGH", "MEDIUM", "LOW"],
  additionalProperties: false,
} as const
