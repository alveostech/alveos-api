import { count, countDistinct, eq } from "drizzle-orm"
import { issueFieldValuesTable } from "$schemas/IssueFieldValuesTable"
import { customFieldsTable } from "$schemas/CustomFieldsTable"
import { db } from "$utils/drizzle/transaction"
import service from "$utils/service"

const customFieldsService = service("customFields")
const customFieldOptionsService = service("customFieldOptions")

export const FIELD_NAME_SCHEMA = { type: "string", maxLength: 255, pattern: "\\S" } as const

export const DUPLICATE_FIELD_MESSAGE = "A custom field with this name already exists"
export const DUPLICATE_OPTION_MESSAGE = "This field already has an option with this name"

/** The field, only if it belongs to `departmentId`: one of another department is treated as not found. */
export const findField = async(departmentId: number, fieldId: number) => {
  const [field] = await customFieldsService.list({ where: { id: fieldId, departmentId }, limit: 1 })
  return field ?? null
}

/** The field's options in the order people see them. */
export const listOptions = (fieldId: number) => customFieldOptionsService.list({ where: { fieldId } })

/** How many issues use each of the department's fields and each option, by id. */
const countValues = async(departmentId: number) => {
  const inDepartment = eq(customFieldsTable.departmentId, departmentId)
  const [fields, options] = await Promise.all([
    db()
      .select({ id: issueFieldValuesTable.fieldId, count: countDistinct(issueFieldValuesTable.issueId) })
      .from(issueFieldValuesTable)
      .innerJoin(customFieldsTable, eq(customFieldsTable.id, issueFieldValuesTable.fieldId))
      .where(inDepartment)
      .groupBy(issueFieldValuesTable.fieldId),
    db()
      .select({ id: issueFieldValuesTable.optionId, count: count() })
      .from(issueFieldValuesTable)
      .innerJoin(customFieldsTable, eq(customFieldsTable.id, issueFieldValuesTable.fieldId))
      .where(inDepartment)
      .groupBy(issueFieldValuesTable.optionId),
  ])
  return {
    fields: new Map(fields.map(row => [row.id, row.count])),
    options: new Map(options.map(row => [row.id, row.count])),
  }
}

/** A department's custom fields, archived ones included, with how many issues use each and each option. */
export const listFields = async(departmentId: number) => {
  const [fields, counts] = await Promise.all([
    customFieldsService.list({
      where: { departmentId },
      columns: { id: true, name: true, kind: true, archivedAt: true },
      with: { options: { columns: { id: true, name: true, archived: true }, orderBy: { position: "asc", id: "asc" } } },
    }),
    countValues(departmentId),
  ])
  return fields.map(field => ({
    ...field,
    issueCount: counts.fields.get(field.id) ?? 0,
    options: field.options.map(option => ({ ...option, issueCount: counts.options.get(option.id) ?? 0 })),
  }))
}

/** One field as `customFieldSchema` shows it, for the routes that change it. */
export const listedField = async(departmentId: number, fieldId: number) => {
  const fields = await listFields(departmentId)
  return fields.find(field => field.id === fieldId) ?? null
}
