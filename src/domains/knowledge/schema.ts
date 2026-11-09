import { z } from "zod"
import { knowledgeFoldersTable } from "$schemas/KnowledgeFoldersTable"
import { knowledgeItemsTable } from "$schemas/KnowledgeItemsTable"
import { usersTable } from "$schemas/UsersTable"
import { selectSchema, zodToJsonSchema } from "$utils/drizzle/jsonSchema"

const knowledgeFolderSelectSchema = selectSchema(knowledgeFoldersTable)
const knowledgeItemSelectSchema = selectSchema(knowledgeItemsTable)
const userSelectSchema = selectSchema(usersTable)

export const knowledgeFolderSchema = zodToJsonSchema("knowledgeFolderSchema", knowledgeFolderSelectSchema)

// an item as shown in the explorer: the storage key stays internal, the author comes as id + name
// (null once the author's account is deleted); an article's content is only sent when it's opened.
// Of the search index, only what the explorer shows (indexStatus, indexError, indexedTimestamp): the
// worker's bookkeeping stays internal. Websites aren't indexed yet, their indexStatus stays PENDING
const knowledgeItemPublicSchema = knowledgeItemSelectSchema.omit({
  s3Key: true,
  authorId: true,
  content: true,
  transcriptionId: true,
  indexPriority: true,
  indexedHash: true,
  indexAttempts: true,
  nextIndexAttemptTimestamp: true,
}).extend({
  author: userSelectSchema.pick({ id: true, name: true }).nullable(),
})

export const knowledgeItemSchema = zodToJsonSchema("knowledgeItemSchema", knowledgeItemPublicSchema)

// an opened article: the item plus its Markdown source
export const knowledgeArticleSchema = zodToJsonSchema(
  "knowledgeArticleSchema",
  knowledgeItemPublicSchema.extend({ content: z.string() }),
)

// a semantic search result: the item, its relevance and its best-matching passages (none for a keyword-only match)
export const knowledgeItemSearchResultSchema = zodToJsonSchema(
  "knowledgeItemSearchResultSchema",
  knowledgeItemPublicSchema.extend({
    score: z.number(),
    snippets: z.array(z.object({ headingPath: z.string().nullable(), text: z.string() })),
  }),
)

export const schemas = [knowledgeFolderSchema, knowledgeItemSchema, knowledgeArticleSchema, knowledgeItemSearchResultSchema]
