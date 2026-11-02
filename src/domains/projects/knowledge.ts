import { knowledgeItemSchema } from "$domains/knowledge/schema"
import { publishedItemsWhere, toKnowledgeItem, withAuthor } from "$domains/knowledge/items"
import { readableDepartmentIds } from "$domains/knowledge/space"
import { readableSpacesWhere } from "$domains/knowledge/ranking"
import type { KnowledgeItemSchema } from "$schemas"
import { fail, ok } from "$utils/actionResult"
import service from "$utils/service"

const projectsService = service("projects")
const projectKnowledgeItemsService = service("projectKnowledgeItems")
const knowledgeItemsService = service("knowledgeItems")
const departmentsService = service("departments")

/** A department as a knowledge item shows where it lives; null is the organization's space. */
const departmentRefSchema = {
  anyOf: [
    {
      type: "object",
      properties: { id: { type: "number" }, name: { type: "string" } },
      required: ["id", "name"],
    },
    { type: "null" },
  ],
} as const

/** A linked item, with the department whose space holds it. */
export const projectKnowledgeItemSchema = {
  type: "object",
  properties: {
    item: knowledgeItemSchema,
    department: departmentRefSchema,
  },
  required: ["item", "department"],
} as const

export const projectKnowledgeSchema = {
  type: "object",
  properties: {
    items: { type: "array", items: projectKnowledgeItemSchema },
    // linked items in spaces the user doesn't read: counted, never shown
    hiddenCount: { type: "number" },
  },
  required: ["items", "hiddenCount"],
} as const

/** Where the user reads in the project's organization; `null` if the project doesn't exist. */
export const projectReadableKnowledge = async(projectId: number, userId: number) => {
  const project = await projectsService.get(projectId)
  if (!project) {
    return null
  }
  const departmentIds = await readableDepartmentIds(userId, project.organizationId)
  return {
    project,
    departmentIds,
    // the published items the user can read: drafts never show in a project
    where: { ...readableSpacesWhere(project.organizationId, departmentIds), ...publishedItemsWhere },
  }
}

/** Items with the department their space belongs to. */
export const withDepartments = async(items: (KnowledgeItemSchema & { author: { id: number, name: string } | null })[]) => {
  const ids = [...new Set(items.flatMap(({ departmentId }) => departmentId === null ? [] : [departmentId]))]
  const departments = ids.length === 0 ? [] : await departmentsService.list({ where: { id: { in: ids } }, columns: { id: true, name: true } })
  const byId = new Map(departments.map(department => [department.id, department]))
  return items.map(item => ({
    item: toKnowledgeItem(item),
    department: item.departmentId === null ? null : byId.get(item.departmentId) ?? null,
  }))
}

/**
 * The knowledge a project links, as the user sees it: only the items of the spaces they read, by title.
 * The others are only counted: a link never grants access.
 */
export const listProjectKnowledge = async({ projectId, userId }: { projectId: number, userId: number }) => {
  const readable = await projectReadableKnowledge(projectId, userId)
  if (!readable) {
    return fail(404, `Project ${projectId} not found`)
  }
  const links = await projectKnowledgeItemsService.list({ where: { projectId }, columns: { itemId: true } })
  const items = links.length === 0
    ? []
    : await knowledgeItemsService.list({
      where: { id: { in: links.map(({ itemId }) => itemId) }, ...readable.where },
      with: withAuthor,
      orderBy: { title: "asc" },
    })
  return ok({ items: await withDepartments(items), hiddenCount: links.length - items.length })
}
