import { JSONSchema7 } from "json-schema"
import { createSelectSchema } from "drizzle-zod"
import { z } from "zod"
import { Table } from "drizzle-orm"

/** A table's select shape as a Zod object schema, ready for `.pick()`/`.omit()`/`.extend()` before converting to JSON Schema. */
export const selectSchema = createSelectSchema

/** Converts any Zod schema to a draft-7 JSON Schema (for Fastify validation/serialization). */
export const zodToJsonSchema = (schema: z.ZodType): JSONSchema7 => {
  const { $schema: _$schema, ...jsonSchema } = z.toJSONSchema(schema, { unrepresentable: "any", target: "draft-7" })
  return jsonSchema as JSONSchema7
}

/** Derives a draft-7 JSON Schema (for Fastify validation/serialization) from a Drizzle table's full select shape. */
export const tableToJsonSchema = (table: Table): JSONSchema7 => {
  return zodToJsonSchema(selectSchema(table))
}
