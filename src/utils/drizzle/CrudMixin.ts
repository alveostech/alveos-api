/*
 * createBaseService is a generic factory: most of its work happens against a
 * generic `TTable extends keyof Schema`, which prevents TypeScript from
 * resolving Drizzle's deep conditional relational types. We therefore strongly
 * type the public surface (inputs/outputs of every method) and use `any` at
 * the Drizzle call boundaries — pretending to know the internal shape would
 * be misleading since TS can't verify it against the real signatures.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-return */

import * as schema from "$schemas"
import { db, DrizzleRelations } from "$utils/drizzle"
import {
  and,
  AnyColumn,
  BuildQueryResult,
  DBQueryConfig,
  eq,
  getColumns,
  KnownKeysOnly,
  or,
  Placeholder,
  RelationsFilter,
  sql,
} from "drizzle-orm"

// -----------------------------------------------------------------------------
// Schema-level aliases
// -----------------------------------------------------------------------------

/** The whole relational schema (tables + relations). */
export type Schema = DrizzleRelations

/** Per-table relational metadata: `{ table, name, relations }`. */
export type TableMeta<TTable extends keyof Schema> = Schema[TTable]

// -----------------------------------------------------------------------------
// Query-config aliases (bound to a specific table)
// -----------------------------------------------------------------------------

/** Full config accepted by `query.findMany` for a specific table. */
type FindManyConfig<TTable extends keyof Schema> =
  DBQueryConfig<"many", Schema, TableMeta<TTable>>

/** Object-style relational `where` filter for a specific table. */
type Where<TTable extends keyof Schema> = NonNullable<FindManyConfig<TTable>["where"]>

/** Object/callback `orderBy` for a specific table. */
type OrderBy<TTable extends keyof Schema> = FindManyConfig<TTable>["orderBy"]

// -----------------------------------------------------------------------------
// Sortable orderBy (string-based)
// -----------------------------------------------------------------------------

/** Column keys of a table (direct columns only, no relations). */
export type ColumnKey<TTable extends keyof Schema> =
  Extract<keyof TableMeta<TTable>["table"]["$inferSelect"], string>

/**
 * A sortable field string: `"field"` (asc) or `"-field"` (desc).
 */
export type SortableField<TTable extends keyof Schema> =
    ColumnKey<TTable> | `-${ColumnKey<TTable>}`

/** Inferred row type for a `findMany` config. */
type Row<TTable extends keyof Schema, TConfig extends FindManyConfig<TTable>> =
  BuildQueryResult<Schema, TableMeta<TTable>, TConfig>

/**
 * Subset of `findMany` config accepted by per-PK lookups (`get`, `mGet`).
 *
 * We pick keys explicitly via intersection (rather than `Pick`) because Drizzle
 * makes `with` conditionally present in `FindManyConfig` based on whether the
 * table has any relations, and `Pick<..., "with">` does not narrow correctly
 * through a generic `TTable` parameter.
 */
type GetByPkConfig<TTable extends keyof Schema> = {
  columns?: FindManyConfig<TTable>["columns"]
  extras?: FindManyConfig<TTable>["extras"]
  with?: FindManyConfig<TTable> extends { with?: infer W } ? W : never
}

// -----------------------------------------------------------------------------
// Insert/select model aliases
// -----------------------------------------------------------------------------

type InsertModel<TTable extends keyof Schema> = TableMeta<TTable>["table"]["$inferInsert"]
type SelectModel<TTable extends keyof Schema> = TableMeta<TTable>["table"]["$inferSelect"]

// -----------------------------------------------------------------------------
// Pagination
// -----------------------------------------------------------------------------

export type PaginatedResult<TRow> = {
  items: TRow[]
  pagination: {
    page: number
    totalPages: number
    totalItems: number
    nItems: number
  }
}

// -----------------------------------------------------------------------------
// Primary-key aliases
// -----------------------------------------------------------------------------

/** Supported PK shapes: a scalar or a flat composite (e.g. `{ tenantId, id }`). */
type PrimaryKey = string | number | Record<string, string | number>

/** Plain equality object built from a PK (e.g. `{ id: 42 }` or `{ tenantId, id }`). */
type PkEqualities = Record<string, string | number>

// -----------------------------------------------------------------------------
// Service options
// -----------------------------------------------------------------------------

/**
 * Options for {@link CrudMixin}.
 *
 * `pk` must return a flat equality object (one entry per PK column). The same
 * object is used both as a relational-query `where` (Drizzle accepts plain
 * column equalities in v2) and converted to `eq()` predicates for plain SQL
 * `update`/`delete` statements.
 */
export interface CreateBaseServiceOptions<
  TPk extends PrimaryKey,
  TTable extends keyof Schema,
  TDefault extends FindManyConfig<TTable>,
> {
  target: TTable
  pk: (pk: TPk) => PkEqualities
  defaultOrder?: OrderBy<TTable> | SortableField<TTable>[]
  defaultSelect?: KnownKeysOnly<TDefault, FindManyConfig<TTable>>
}

// -----------------------------------------------------------------------------
// Factory — returns a service instance directly
// -----------------------------------------------------------------------------

const LIST_PAGINATED_N_ITEMS = 10

export default function CrudMixin<
  TPk extends PrimaryKey,
  TTable extends keyof Schema,
  TDefault extends FindManyConfig<TTable>,
>(options: CreateBaseServiceOptions<TPk, TTable, TDefault>) {
  const { target, pk: pkFn, defaultOrder, defaultSelect } = options

  const table = schema[target] as TableMeta<TTable>["table"]

  const allColumns = getColumns(table) as Record<string, AnyColumn>
  const firstColumn: AnyColumn | undefined = Object.values(allColumns)[0]
  if (!firstColumn) {
    throw new Error(`Table "${target as string}" has no columns`)
  }
  const placeholderColumn: AnyColumn = firstColumn

  const pkToFilter = (pk: TPk): Where<TTable> => pkFn(pk) as Where<TTable>

  const pkToCondition = (pk: TPk) => {
    const equalities = pkFn(pk)
    return and(
      ...Object.entries(equalities).map(([key, value]) => {
        const column = allColumns[key]
        if (!column) {
          throw new Error(`Primary key column "${key}" does not exist on table "${target as string}"`)
        }
        return eq(column, value)
      }),
    )
  }

  const findMany = <TConfig extends FindManyConfig<TTable>>(
    config?: FindManyConfig<TTable>,
  ): Promise<Row<TTable, TConfig>[]> => {
    return (db().query as any)[target].findMany(config)
  }

  const parseSortableOrderBy = (sortable: SortableField<TTable>[]): OrderBy<TTable> => {
    const result: Record<string, "asc" | "desc"> = {}
    for (const field of sortable) {
      if (field.startsWith("-")) {
        result[field.slice(1)] = "desc"
      } else {
        result[field] = "asc"
      }
    }
    return result as OrderBy<TTable>
  }

  const resolveOrderBy = (orderBy?: OrderBy<TTable> | SortableField<TTable>[]): OrderBy<TTable> | undefined => {
    const targetOrderBy = orderBy ?? defaultOrder
    if (!targetOrderBy) {
      return undefined
    }
    if (Array.isArray(targetOrderBy)) {
      return parseSortableOrderBy(targetOrderBy)
    }
    return targetOrderBy
  }

  // ---------------------------------------------------------------------------
  // Service instance
  // ---------------------------------------------------------------------------

  const service = {
    target,
    defaultSelect,
    defaultOrder,
    table,
    pkToFilter,
    pkToCondition,
    LIST_PAGINATED_N_ITEMS,

    get drizzle() {
      return db()
    },

    get query() {
      return (db().query as any)[target]
    },

    list<TConfig extends FindManyConfig<TTable>>(
      config?: KnownKeysOnly<TConfig, FindManyConfig<TTable>> & { orderBy?: OrderBy<TTable> | SortableField<TTable>[] },
    ): Promise<Row<TTable, TConfig>[]> {
      return findMany<TConfig>({
        ...(config as FindManyConfig<TTable>),
        orderBy: resolveOrderBy(config?.orderBy),
      })
    },

    listDefault(config?: {
      limit?: number | Placeholder
      offset?: number | Placeholder
      where?: Where<TTable>
      orderBy?: OrderBy<TTable> | SortableField<TTable>[]
    }): Promise<Row<TTable, TDefault>[]> {
      return findMany<TDefault>({
        ...(defaultSelect as FindManyConfig<TTable>),
        ...(config as FindManyConfig<TTable>),
        orderBy: resolveOrderBy(config?.orderBy),
      })
    },

    async get<TConfig extends GetByPkConfig<TTable>>(
      pk: TPk,
      config?: KnownKeysOnly<TConfig, GetByPkConfig<TTable>>,
    ): Promise<Row<TTable, TConfig & FindManyConfig<TTable>> | null> {
      const [row] = await findMany<TConfig & FindManyConfig<TTable>>({
        ...(config as FindManyConfig<TTable>),
        where: pkToFilter(pk),
        limit: 1,
      })
      return row ?? null
    },

    async getOrFail<TConfig extends GetByPkConfig<TTable>>(
      pk: TPk,
      config?: KnownKeysOnly<TConfig, GetByPkConfig<TTable>>,
    ): Promise<Row<TTable, TConfig & FindManyConfig<TTable>>> {
      const row = await service.get(pk, config)
      if (!row) {
        throw new Error("Not found")
      }
      return row
    },

    async getDefault(pk: TPk): Promise<Row<TTable, TDefault> | null> {
      const [row] = await findMany<TDefault>({
        ...(defaultSelect as FindManyConfig<TTable>),
        where: pkToFilter(pk),
        limit: 1,
      })
      return row ?? null
    },

    async getDefaultOrFail(pk: TPk): Promise<Row<TTable, TDefault>> {
      const row = await service.getDefault(pk)
      if (!row) {
        throw new Error("Not found")
      }
      return row
    },

    async mGet<TConfig extends GetByPkConfig<TTable>>(
      pks: TPk[],
      config?: KnownKeysOnly<TConfig, GetByPkConfig<TTable>>,
    ): Promise<(Row<TTable, TConfig & FindManyConfig<TTable>> | null)[]> {
      if (pks.length === 0) {
        return []
      }
      const where = { OR: pks.map(pk => pkFn(pk)) } as Where<TTable>
      const rows = await findMany<TConfig & FindManyConfig<TTable>>({
        ...(config as FindManyConfig<TTable>),
        where,
      })
      return pks.map(pk => {
        const equalities = pkFn(pk)
        const keys = Object.keys(equalities)
        const found = (rows as readonly Record<string, unknown>[])
          .find(row => keys.every(key => row[key] === equalities[key]))
        return (found as Row<TTable, TConfig & FindManyConfig<TTable>> | undefined) ?? null
      })
    },

    async mGetOrFail<TConfig extends GetByPkConfig<TTable>>(
      pks: TPk[],
      config?: KnownKeysOnly<TConfig, GetByPkConfig<TTable>>,
    ): Promise<Row<TTable, TConfig & FindManyConfig<TTable>>[]> {
      const rows = await service.mGet(pks, config)
      if (rows.some(r => r === null)) {
        throw new Error("Not found")
      }
      return rows as Row<TTable, TConfig & FindManyConfig<TTable>>[]
    },

    async mGetDefault(pks: TPk[]): Promise<(Row<TTable, TDefault> | null)[]> {
      if (pks.length === 0) {
        return []
      }
      const where = { OR: pks.map(pk => pkFn(pk)) } as Where<TTable>
      const rows = await findMany<TDefault>({
        ...(defaultSelect as FindManyConfig<TTable>),
        where,
      })
      return pks.map(pk => {
        const equalities = pkFn(pk)
        const keys = Object.keys(equalities)
        const found = (rows as readonly Record<string, unknown>[])
          .find(row => keys.every(key => row[key] === equalities[key]))
        return (found as Row<TTable, TDefault> | undefined) ?? null
      })
    },

    async mGetDefaultOrFail(pks: TPk[]): Promise<Row<TTable, TDefault>[]> {
      const rows = await service.mGetDefault(pks)
      if (rows.some(r => r === null)) {
        throw new Error("Not found")
      }
      return rows as Row<TTable, TDefault>[]
    },

    async update(pk: TPk | TPk[], data: Partial<InsertModel<TTable>>): Promise<number> {
      const pks = Array.isArray(pk) ? pk : [pk]
      if (pks.length === 0) {
        return 0
      }
      const out = await (db().update(table) as any)
        .set(data)
        .where(or(...pks.map(p => pkToCondition(p))))
        .returning({ _: placeholderColumn }) as unknown[]
      return out.length
    },

    async delete(pk: TPk | TPk[]): Promise<number> {
      const pks = Array.isArray(pk) ? pk : [pk]
      if (pks.length === 0) {
        return 0
      }
      const out = await (db().delete(table) as any)
        .where(or(...pks.map(p => pkToCondition(p))))
        .returning({ _: placeholderColumn }) as unknown[]
      return out.length
    },

    async insert<T extends InsertModel<TTable> | InsertModel<TTable>[]>(
      data: T,
    ): Promise<T extends InsertModel<TTable>[] ? SelectModel<TTable>[] : SelectModel<TTable>> {
      const out = await (db().insert(table) as any)
        .values(data)
        .returning(allColumns) as SelectModel<TTable>[]
      return (Array.isArray(data) ? out : out[0]) as never
    },

    async count(config?: { where?: Where<TTable> }): Promise<number> {
      const firstColumnKey = Object.keys(allColumns)[0] as string
      const subquery = (db().query as any)[target].findMany({
        where: config?.where,
        columns: {
          [firstColumnKey]: true,
        } as FindManyConfig<TTable>["columns"],
      } as FindManyConfig<TTable>)
      const total: number = await db().$count(sql`(${subquery})`)
      return total
    },

    // Pagination/where/orderBy live in their own first argument, separate from
    // the rest of the query config (`with`/`columns`/`extras`/...) in the
    // second. They can't be merged into one intersected object: TypeScript
    // only infers `TConfig` from `with`/`columns` through a *naked*
    // `KnownKeysOnly<TConfig, ...>` member (mapped types over a bare type
    // parameter are the one shape it infers backward through); intersecting
    // extra sibling keys (`page`, `nItems`, not real FindManyConfig keys) into
    // that same object gets THEM swallowed into TConfig's inference too, where
    // `KnownKeysOnly` then maps them to `never` and rejects the real values.
    // Wrapping the generic side in `Omit<...>` instead (the previous approach)
    // avoids that but breaks inference entirely, since `Omit`/`Pick` over a
    // naked type parameter isn't homomorphic. Two separate parameters sidesteps
    // both failure modes.
    async paginatedList<TConfig extends FindManyConfig<TTable>>(
      pagination: {
        page?: number | undefined
        nItems?: number | undefined
        where?: Where<TTable>
        orderBy?: OrderBy<TTable> | SortableField<TTable>[]
      },
      queryConfig?: KnownKeysOnly<TConfig, FindManyConfig<TTable>>,
    ): Promise<PaginatedResult<Row<TTable, TConfig>>> {
      const {
        page = 1,
        nItems = LIST_PAGINATED_N_ITEMS,
        where,
        orderBy,
      } = pagination

      const totalItems = await service.count({ where })
      const totalPages = Math.max(1, Math.ceil(totalItems / nItems))
      const normalizedPage = Math.max(1, Math.min(page, totalPages))
      const offset = Math.max(0, (normalizedPage - 1) * nItems)

      const items = await findMany<TConfig>({
        ...(queryConfig as FindManyConfig<TTable>),
        where,
        orderBy: resolveOrderBy(orderBy),
        limit: nItems,
        offset,
      })

      return {
        items,
        pagination: {
          page: normalizedPage,
          totalPages,
          totalItems,
          nItems,
        },
      }
    },

    async paginatedListDefault(config: {
      page?: number | undefined
      nItems?: number | undefined
      where?: Where<TTable>
      orderBy?: OrderBy<TTable> | SortableField<TTable>[]
    }): Promise<PaginatedResult<Row<TTable, TDefault>>> {
      const {
        page = 1,
        nItems = LIST_PAGINATED_N_ITEMS,
        where,
        orderBy,
      } = config

      const totalItems = await service.count({ where })
      const totalPages = Math.max(1, Math.ceil(totalItems / nItems))
      const normalizedPage = Math.max(1, Math.min(page, totalPages))
      const offset = Math.max(0, (normalizedPage - 1) * nItems)

      const items = await findMany<TDefault>({
        ...(defaultSelect as FindManyConfig<TTable>),
        where,
        orderBy: resolveOrderBy(orderBy),
        limit: nItems,
        offset,
      })

      return {
        items,
        pagination: {
          page: normalizedPage,
          totalPages,
          totalItems,
          nItems,
        },
      }
    },
  }

  return service
}

// -----------------------------------------------------------------------------
// Public re-exports
// -----------------------------------------------------------------------------

export type CrudService<
  TPk extends PrimaryKey = any,
  TTable extends keyof Schema = any,
  TDefault extends FindManyConfig<TTable> = any,
> = ReturnType<typeof CrudMixin<TPk, TTable, TDefault>>

export type InferQuery<
  TService extends { target: keyof Schema },
  TConfig extends FindManyConfig<TService["target"]>,
> = Row<TService["target"], TConfig>

export type { RelationsFilter }
