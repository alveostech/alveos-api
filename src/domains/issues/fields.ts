import { and, eq, exists, ne, not, notExists, sql, type SQL } from "drizzle-orm"
import type { PgColumn } from "drizzle-orm/pg-core"
import { customFieldsTable } from "$schemas/CustomFieldsTable"
import { issueFieldValuesTable } from "$schemas/IssueFieldValuesTable"
import { issueStatusesTable } from "$schemas/IssueStatusesTable"
import { issueTypeFieldsTable } from "$schemas/IssueTypeFieldsTable"
import { CUSTOM_FIELD_KIND, ISSUE_CHANNEL, ISSUE_STATUS_KIND } from "$types/issues"
import { db } from "$utils/drizzle/transaction"
import service from "$utils/service"

const issueTypeFieldsService = service("issueTypeFields")
const issueFieldValuesService = service("issueFieldValues")

const DATE = /^\d{4}-\d{2}-\d{2}$/

export const MAX_FIELD_TEXT_LENGTH = 2000

/** A field's value as the routes take it: `value` for text and dates, `optionIds` for selects. */
export type FieldValueInput = { fieldId: number, value?: string | null, optionIds?: number[] }

// body schema of a value, shared by the routes that set one
export const FIELD_VALUE_PROPERTIES = {
  value: { type: ["string", "null"], maxLength: MAX_FIELD_TEXT_LENGTH },
  optionIds: { type: "array", maxItems: 100, items: { type: "number" } },
} as const

/** The fields an issue of `typeId` uses, in form order, archived ones left out unless asked for. */
export const listTypeFields = async(typeId: number, { archived = false } = {}) => {
  const rows = await issueTypeFieldsService.list({
    where: { typeId },
    columns: { fieldId: true, required: true },
    with: {
      field: {
        columns: { id: true, name: true, kind: true, archivedAt: true },
        with: { options: { columns: { id: true, name: true, archived: true }, orderBy: { position: "asc", id: "asc" } } },
      },
    },
  })
  return rows.filter(row => archived || row.field.archivedAt === null)
}

type TypeField = Awaited<ReturnType<typeof listTypeFields>>[number]

/** What a value comes to in `IssueFieldValues`: no rows when it's empty. */
type ValueRow = { text?: string, date?: string, optionId?: number }

/**
 * The rows for a value of `field`, or `null` when it doesn't fit the field's kind. An archived
 * option can't be picked, unless the issue already has it (`currentOptionIds`).
 */
export const toValueRows = ({ field }: TypeField, { value, optionIds = [] }: FieldValueInput, currentOptionIds: number[] = []): ValueRow[] | null => {
  const text = value?.trim() ?? ""
  switch (field.kind) {
    case CUSTOM_FIELD_KIND.TEXT:
      return optionIds.length === 0 ? (text ? [{ text }] : []) : null
    case CUSTOM_FIELD_KIND.DATE:
      if (optionIds.length > 0 || (text && !DATE.test(text))) {
        return null
      }
      return text ? [{ date: text }] : []
    case CUSTOM_FIELD_KIND.SINGLE_SELECT:
    case CUSTOM_FIELD_KIND.MULTI_SELECT: {
      const ids = [...new Set(optionIds)]
      const pickable = field.options.filter(option => !option.archived || currentOptionIds.includes(option.id))
      if (text || !ids.every(id => pickable.some(option => option.id === id))) {
        return null
      }
      if (field.kind === CUSTOM_FIELD_KIND.SINGLE_SELECT && ids.length > 1) {
        return null
      }
      return ids.map(optionId => ({ optionId }))
    }
  }
}

/**
 * Checks the values of a new issue against its type's fields: each must be a field the type uses
 * and fit its kind, and every required field must have one. Returns the rows by field id, or the
 * reason it can't.
 */
export const toNewIssueValueRows = (fields: TypeField[], values: FieldValueInput[]) => {
  if (new Set(values.map(value => value.fieldId)).size !== values.length) {
    return { error: "Each field can only be given once" }
  }

  const rows: (ValueRow & { fieldId: number })[] = []
  for (const input of values) {
    const field = fields.find(current => current.fieldId === input.fieldId)
    const valueRows = field && toValueRows(field, input)
    if (!valueRows) {
      return { error: `The value of field ${input.fieldId} doesn't fit it` }
    }
    rows.push(...valueRows.map(row => ({ ...row, fieldId: input.fieldId })))
  }

  const missing = fields.find(field => field.required && !rows.some(row => row.fieldId === field.fieldId))
  if (missing) {
    return { error: `${missing.field.name} is required` }
  }
  return { rows }
}

/** Replaces what an issue holds in a field; call it inside the change's transaction. */
export const saveFieldValue = async(issueId: number, fieldId: number, rows: ValueRow[]) => {
  await db()
    .delete(issueFieldValuesTable)
    .where(and(eq(issueFieldValuesTable.issueId, issueId), eq(issueFieldValuesTable.fieldId, fieldId)))
  if (rows.length > 0) {
    await issueFieldValuesService.insert(rows.map(row => ({ ...row, issueId, fieldId })))
  }
}

/** What an issue holds in its fields, as the API shows it: text or date in `value`, picks in `optionIds`. */
export const fieldValuesOf = async(issueId: number) => {
  const rows = await issueFieldValuesService.list({ where: { issueId } })
  const byField = new Map<number, { value: string | null, optionIds: number[] }>()
  for (const { fieldId, text, date, optionId } of rows) {
    const current = byField.get(fieldId) ?? { value: null, optionIds: [] }
    byField.set(fieldId, {
      value: text ?? date ?? current.value,
      optionIds: optionId === null ? current.optionIds : [...current.optionIds, optionId],
    })
  }
  return byField
}

/** The event's `to`: option ids for selects, otherwise the text or date. */
export const eventValue = (rows: ValueRow[]) => {
  if (rows.length === 0) {
    return null
  }
  return rows[0]?.optionId === undefined ? rows[0]?.text ?? rows[0]?.date ?? null : rows.flatMap(row => row.optionId ?? [])
}

/** The fields an issue shows: its type's, plus archived ones that hold a value, read-only. */
export const issueFields = async(issueId: number, typeId: number) => {
  const [fields, values] = await Promise.all([listTypeFields(typeId, { archived: true }), fieldValuesOf(issueId)])
  return fields
    .filter(({ field }) => field.archivedAt === null || values.has(field.id))
    .map(({ field, required }) => ({
      id: field.id,
      name: field.name,
      kind: field.kind,
      required,
      archived: field.archivedAt !== null,
      options: field.options,
      value: values.get(field.id)?.value ?? null,
      optionIds: values.get(field.id)?.optionIds ?? [],
    }))
}

type IssueColumns = { id: PgColumn, typeId: PgColumn, statusId: PgColumn, channel: PgColumn }

/**
 * Whether an issue needs triage: it came from a customer, it isn't closed, and one of its type's
 * required fields is empty. Staff can't create such an issue, and an older issue doesn't land here
 * when a field becomes required.
 */
export const needsTriage = (issue: IssueColumns): SQL => and(
  ne(issue.channel, ISSUE_CHANNEL.INTERNAL),
  exists(
    db().select({ id: sql`1` }).from(issueStatusesTable).where(and(
      eq(issueStatusesTable.id, issue.statusId),
      ne(issueStatusesTable.kind, ISSUE_STATUS_KIND.DONE),
    )),
  ),
  exists(
    db().select({ id: sql`1` }).from(issueTypeFieldsTable)
      .innerJoin(customFieldsTable, eq(customFieldsTable.id, issueTypeFieldsTable.fieldId))
      .where(and(
        eq(issueTypeFieldsTable.typeId, issue.typeId),
        eq(issueTypeFieldsTable.required, true),
        sql`${customFieldsTable.archivedAt} is null`,
        notExists(
          db().select({ id: sql`1` }).from(issueFieldValuesTable).where(and(
            eq(issueFieldValuesTable.issueId, issue.id),
            eq(issueFieldValuesTable.fieldId, issueTypeFieldsTable.fieldId),
          )),
        ),
      )),
  ),
) as SQL

/** The opposite of `needsTriage`, for listings that keep such issues off the board. */
export const offTriage = (issue: IssueColumns) => not(needsTriage(issue))

/** The names of the required fields left empty on each of the issues, by issue id. */
export const missingFieldsOf = async(issues: { id: number, typeId: number }[]) => {
  const typeIds = [...new Set(issues.map(issue => issue.typeId))]
  const issueIds = issues.map(issue => issue.id)
  if (issueIds.length === 0) {
    return new Map<number, string[]>()
  }
  const [required, values] = await Promise.all([
    issueTypeFieldsService.list({
      where: { typeId: { in: typeIds }, required: true, field: { archivedAt: { isNull: true } } },
      columns: { typeId: true, fieldId: true },
      with: { field: { columns: { name: true } } },
    }),
    issueFieldValuesService.list({ where: { issueId: { in: issueIds } }, columns: { issueId: true, fieldId: true } }),
  ])
  return new Map(issues.map(issue => [
    issue.id,
    required
      .filter(row => row.typeId === issue.typeId && !values.some(value => value.issueId === issue.id && value.fieldId === row.fieldId))
      .map(row => row.field.name),
  ]))
}
