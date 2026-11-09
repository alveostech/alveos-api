import { creationDraftFilesTable } from "$schemas/CreationDraftFilesTable"
import { CREATION_DRAFT_KIND, CREATION_DRAFT_STATUS } from "$types/creationDrafts"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const ROLE = { type: "string", enum: ["ADMIN", "MEMBER"] } as const
// YYYY-MM-DD, as projects take them
const DATE = { type: ["string", "null"], pattern: "^\\d{4}-\\d{2}-\\d{2}$" } as const

// Strict (every property required, no others): also the model's tool input, which needs it that way

export const ORGANIZATION_PROPOSAL_SCHEMA = {
  type: "object",
  properties: {
    name: { type: ["string", "null"], maxLength: 255 },
    description: { type: "string", maxLength: 5000 },
    departments: {
      type: "array",
      maxItems: 50,
      items: {
        type: "object",
        properties: {
          name: { type: "string", maxLength: 255 },
          description: { type: "string", maxLength: 2000 },
        },
        required: ["name", "description"],
        additionalProperties: false,
      },
    },
    people: {
      type: "array",
      maxItems: 200,
      items: {
        type: "object",
        properties: {
          name: { type: "string", maxLength: 255 },
          email: { type: ["string", "null"], maxLength: 255 },
          role: ROLE,
          departments: { type: "array", items: { type: "string", maxLength: 255 } },
        },
        required: ["name", "email", "role", "departments"],
        additionalProperties: false,
      },
    },
    projects: {
      type: "array",
      maxItems: 50,
      items: {
        type: "object",
        properties: {
          name: { type: "string", maxLength: 255 },
          description: { type: "string", maxLength: 5000 },
          leadDepartment: { type: ["string", "null"], maxLength: 255 },
          startDate: DATE,
          endDate: DATE,
          members: { type: "array", items: { type: "string", maxLength: 255 } },
        },
        required: ["name", "description", "leadDepartment", "startDate", "endDate", "members"],
        additionalProperties: false,
      },
    },
  },
  required: ["name", "description", "departments", "people", "projects"],
  additionalProperties: false,
} as const

export const PROJECT_PROPOSAL_SCHEMA = {
  type: "object",
  properties: {
    name: { type: ["string", "null"], maxLength: 255 },
    description: { type: "string", maxLength: 5000 },
    leadDepartmentId: { type: ["number", "null"] },
    startDate: DATE,
    endDate: DATE,
    members: {
      type: "array",
      maxItems: 500,
      items: {
        type: "object",
        properties: { userId: { type: "number" }, role: ROLE },
        required: ["userId", "role"],
        additionalProperties: false,
      },
    },
  },
  required: ["name", "description", "leadDepartmentId", "startDate", "endDate", "members"],
  additionalProperties: false,
} as const

export const organizationProposalSchema = { $id: "organizationProposalSchema", ...ORGANIZATION_PROPOSAL_SCHEMA } as const
export const projectProposalSchema = { $id: "projectProposalSchema", ...PROJECT_PROPOSAL_SCHEMA } as const

export const creationDraftFileSchema = zodToJsonSchema("creationDraftFileSchema", selectSchema(creationDraftFilesTable).pick({
  id: true,
  fileName: true,
  mimeType: true,
  size: true,
  status: true,
  durationSeconds: true,
  creationTimestamp: true,
}))

export const creationDraftSchema = {
  $id: "creationDraftSchema",
  type: "object",
  properties: {
    id: { type: "number" },
    kind: { type: "string", enum: Object.values(CREATION_DRAFT_KIND) },
    status: { type: "string", enum: Object.values(CREATION_DRAFT_STATUS) },
    // a project draft's organization; an organization draft's own, once confirmed
    organizationId: { type: ["number", "null"] },
    departmentId: { type: ["number", "null"] },
    messages: {
      type: "array",
      items: {
        type: "object",
        properties: {
          role: { type: "string", enum: ["user", "assistant"] },
          text: { type: "string" },
          fileIds: { type: "array", items: { type: "number" } },
          at: { type: "string" },
        },
        required: ["role", "text", "fileIds", "at"],
      },
    },
    // the shape follows `kind`; null before the model's first answer
    organizationProposal: { anyOf: [organizationProposalSchema, { type: "null" }] },
    projectProposal: { anyOf: [projectProposalSchema, { type: "null" }] },
    // what still has to be known before it can be created (e.g. "name")
    missing: { type: "array", items: { type: "string" } },
    files: { type: "array", items: creationDraftFileSchema },
  },
  required: ["id", "kind", "status", "organizationId", "departmentId", "messages", "organizationProposal", "projectProposal", "missing", "files"],
} as const

export const schemas = [organizationProposalSchema, projectProposalSchema, creationDraftFileSchema, creationDraftSchema]
