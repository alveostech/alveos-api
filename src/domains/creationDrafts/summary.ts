import { draftFilesForModel } from "./files"
import { conversationText } from "./prompts"
import { createKnowledgeArticle } from "$domains/knowledge/createKnowledgeArticle"
import { MAX_ARTICLE_CONTENT_LENGTH } from "$domains/knowledge/items"
import type { KnowledgeSpace } from "$domains/knowledge/space"
import type { CreationDraftSchema } from "$schemas/CreationDraftsTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { CREATION_DRAFT_KIND } from "$types/creationDrafts"
import type { Locale } from "$utils/i18n"
import { LlmUnavailableError, generateJson } from "$utils/llm"

const LANGUAGES: Record<Locale, string> = { en: "English", it: "Italian", de: "German", ro: "Romanian" }

const SYSTEM_PROMPT = `You write the first article of a knowledge base in Alveos, a ticketing and knowledge platform: an overview of {{subject}}, for the people who'll work in it.

From the files, the conversation and the final proposal, write in Markdown:
- what it is and what it does, in a short opening paragraph;
- its {{parts}}, each with a line or two;
- the facts that matter to someone joining (goals, dates, ways of working, contacts), only those the files give;
- a short "Sources" list naming the files it comes from.
Use only what the files and the conversation say: never invent. Headings (##) and short paragraphs, no tables unless the files have one.
Write in {{language}}. The title is short: "{{titleHint}}".`

const MODEL_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    content: { type: "string" },
  },
  required: ["title", "content"],
  additionalProperties: false,
} as const

/**
 * The overview article written once the draft is confirmed, at the root of `space` (the new organization's,
 * or the project's): published, its author the creator. Null when the model isn't there or didn't answer:
 * creating isn't held up by it.
 */
export const writeDraftSummary = async({ draft, space, author, name, locale }: {
  draft: CreationDraftSchema
  space: KnowledgeSpace
  author: { id: number, name: string }
  name: string
  locale: Locale
}) => {
  const organization = draft.kind === CREATION_DRAFT_KIND.ORGANIZATION
  const files = await draftFilesForModel(draft.id)
  if (!files.text && draft.messages.length === 0) {
    return null
  }
  const system = SYSTEM_PROMPT
    .replace("{{subject}}", organization ? "an organization" : "a project")
    .replace("{{parts}}", organization ? "departments and active projects" : "people and their roles, and its milestones")
    .replace("{{language}}", LANGUAGES[locale])
    .replace("{{titleHint}}", name)

  let article: { title: string, content: string }
  try {
    article = await generateJson<{ title: string, content: string }>({
      system,
      prompt: `# Files\n\n${files.text || "(none)"}\n\n# Conversation\n\n${conversationText(draft.messages)}\n\n# Final proposal\n\n${JSON.stringify(draft.proposal)}`,
      images: files.images,
      usage: { organizationId: space.organizationId, creationDraftId: draft.id, userId: author.id, operation: AI_USAGE_OPERATION.CREATION_DRAFT },
      maxTokens: 8000,
    }, MODEL_SCHEMA)
  } catch (error) {
    if (error instanceof LlmUnavailableError) {
      console.error(`Summary of draft ${draft.id} not written`, error)
      return null
    }
    throw error
  }
  const title = article.title.trim().slice(0, 255) || name
  const content = article.content.trim().slice(0, MAX_ARTICLE_CONTENT_LENGTH)
  if (!content) {
    return null
  }
  const created = await createKnowledgeArticle({ space, folderId: null, title, content, isDraft: false, author })
  return created.error ? null : created.data.id
}
