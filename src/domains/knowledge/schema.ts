import { knowledgeFoldersTable } from "$schemas/KnowledgeFoldersTable"
import { knowledgeItemsTable } from "$schemas/KnowledgeItemsTable"
import { usersTable } from "$schemas/UsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const knowledgeFolderSelectSchema = selectSchema(knowledgeFoldersTable)
const knowledgeItemSelectSchema = selectSchema(knowledgeItemsTable)
const userSelectSchema = selectSchema(usersTable)

export const knowledgeFolderSchema = zodToJsonSchema("knowledgeFolderSchema", knowledgeFolderSelectSchema)

// an item as shown in the explorer: the storage key stays internal, the author comes as id + name
// (null once the author's account is deleted)
export const knowledgeItemSchema = zodToJsonSchema(
  "knowledgeItemSchema",
  knowledgeItemSelectSchema.omit({ s3Key: true, authorId: true }).extend({
    author: userSelectSchema.pick({ id: true, name: true }).nullable(),
  }),
)

export const schemas = [knowledgeFolderSchema, knowledgeItemSchema]
