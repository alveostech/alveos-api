import { FILTER_OPERATOR } from "$types/filters"

/**
 * One visual filter as the frontend sends it: never a typed query to parse. `field` names one of
 * the route's filterable fields, `values` holds option ids, a text or YYYY-MM-DD dates.
 */
export type StructuredFilter = { field: string, operator: FILTER_OPERATOR, values: string[] }

/** A relational `where` condition on the listing's target table, e.g. `{ statusId: { in: [1, 2] } }`. */
type Condition = Record<string, unknown>

/** Turns one filter on a field into a condition, or `null` when the operator or values don't fit the field. */
export type FilterField = (filter: Pick<StructuredFilter, "operator" | "values">) => Condition | null

/** An ILIKE pattern matching `query` anywhere, with its own `%`, `_` and `\` taken literally. */
export const containsPattern = (query: string) => `%${query.replace(/[\\%_]/g, "\\$&")}%`

const ID = /^\d+$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * A column holding an id picked from a list (status, type, assignee...). With `nullable`, "is none of"
 * keeps the rows with no value, which SQL's NOT IN would drop.
 */
export const idField = (column: string, { nullable = false } = {}): FilterField => ({ operator, values }) => {
  if (!values.every(value => ID.test(value))) {
    return null
  }
  const ids = values.map(Number)
  if (operator === FILTER_OPERATOR.IS_ANY_OF) {
    return { [column]: { in: ids } }
  }
  if (operator === FILTER_OPERATOR.IS_NONE_OF) {
    return nullable ? { OR: [{ [column]: { notIn: ids } }, { [column]: { isNull: true } }] } : { [column]: { notIn: ids } }
  }
  return null
}

/** A column holding one of an enum's values (e.g. priority): the option ids are the values themselves. */
export const enumField = (column: string, allowed: readonly string[]): FilterField => ({ operator, values }) => {
  if (!values.every(value => allowed.includes(value))) {
    return null
  }
  if (operator === FILTER_OPERATOR.IS_ANY_OF) {
    return { [column]: { in: values } }
  }
  if (operator === FILTER_OPERATOR.IS_NONE_OF) {
    return { [column]: { notIn: values } }
  }
  return null
}

/** An array column of free tags (e.g. labels): "is any of" means it shares at least one with `values`. */
export const tagsField = (column: string): FilterField => ({ operator, values }) => {
  if (operator === FILTER_OPERATOR.IS_ANY_OF) {
    return { [column]: { arrayOverlaps: values } }
  }
  if (operator === FILTER_OPERATOR.IS_NONE_OF) {
    return { NOT: { [column]: { arrayOverlaps: values } } }
  }
  return null
}

/** A text column, matched case-insensitively. */
export const textField = (column: string): FilterField => ({ operator, values }) =>
  operator === FILTER_OPERATOR.CONTAINS && values.length === 1 && values[0]?.trim()
    ? { [column]: { ilike: containsPattern(values[0].trim()) } }
    : null

/** A date column (YYYY-MM-DD); rows without a date never match. BETWEEN includes both ends. */
export const dateField = (column: string): FilterField => ({ operator, values }) => {
  if (!values.every(value => DATE.test(value))) {
    return null
  }
  const [from, to] = values
  if (operator === FILTER_OPERATOR.BEFORE && values.length === 1) {
    return { [column]: { lt: from } }
  }
  if (operator === FILTER_OPERATOR.AFTER && values.length === 1) {
    return { [column]: { gt: from } }
  }
  if (operator === FILTER_OPERATOR.BETWEEN && values.length === 2) {
    return { [column]: { gte: from, lte: to } }
  }
  return null
}

/**
 * The conditions of every filter, to AND together with the listing's own `where`; `null` if one of
 * them doesn't fit its field (the route answers 400). Filters on the same field AND too.
 */
export const buildFilters = (filters: StructuredFilter[], fields: Record<string, FilterField>): Condition[] | null => {
  const conditions: Condition[] = []
  for (const { field, ...filter } of filters) {
    const condition = fields[field]?.(filter) ?? null
    if (!condition) {
      return null
    }
    conditions.push(condition)
  }
  return conditions
}

/** The body schema of a route's `filters`, its `field` limited to the route's filterable fields. */
export const filtersBodySchema = <const TFields extends readonly string[]>(fields: TFields) => ({
  type: "array",
  maxItems: 20,
  items: {
    type: "object",
    properties: {
      field: { type: "string", enum: fields },
      operator: {
        type: "string",
        enum: [
          FILTER_OPERATOR.IS_ANY_OF,
          FILTER_OPERATOR.IS_NONE_OF,
          FILTER_OPERATOR.CONTAINS,
          FILTER_OPERATOR.BEFORE,
          FILTER_OPERATOR.AFTER,
          FILTER_OPERATOR.BETWEEN,
        ],
      },
      values: { type: "array", minItems: 1, maxItems: 100, items: { type: "string", maxLength: 255 } },
    },
    required: ["field", "operator", "values"],
    additionalProperties: false,
  },
}) as const
