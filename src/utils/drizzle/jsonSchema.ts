import { JSONSchema7 } from "json-schema"
import { createSelectSchema } from "drizzle-zod"
import { z } from "zod"
import { Table } from "drizzle-orm"

/** A table's select shape as a Zod object schema, ready for `.pick()`/`.omit()`/`.extend()` before converting to JSON Schema. */
export const selectSchema = createSelectSchema

/** Converts any Zod schema to a draft-7 JSON Schema (for Fastify validation/serialization), named via `$id` so it can be registered with `server.addSchema()` and shows up as a named component in the generated OpenAPI doc/SDK. */
export const zodToJsonSchema = (id: string, schema: z.ZodType): JSONSchema7 => {
  const { $schema: _$schema, ...jsonSchema } = z.toJSONSchema(schema, { unrepresentable: "any", target: "draft-7" })
  return { $id: id, ...jsonSchema } as JSONSchema7
}

/** Derives a draft-7 JSON Schema (for Fastify validation/serialization) from a Drizzle table's full select shape. */
export const tableToJsonSchema = (id: string, table: Table): JSONSchema7 => {
  return zodToJsonSchema(id, selectSchema(table))
}
