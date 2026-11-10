import { type Column, getColumnTable, getTableName, sql } from "drizzle-orm"

/**
 * A column as "Table"."column". Inside a correlated subquery of a single-table select, drizzle writes columns
 * unqualified, so "id" would name the subquery's own table: subqueries spell every column with this.
 */
export const qualified = (column: Column) => sql.raw(`"${getTableName(getColumnTable(column))}"."${column.name}"`)
