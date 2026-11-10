import { AsyncLocalStorage } from "node:async_hooks"
import { and, eq, isNull, or } from "drizzle-orm"
import { aiPromptVersionsTable } from "$schemas"
import type { AI_PROMPT_KEY } from "$types/aiPrompts"
import { drizzle } from "$utils/drizzle/instance"

/** A staff preview of a draft: inside it, the prompt it's about is the draft, and the calls are the staff's. */
export type PromptPreview = {
  promptKey: AI_PROMPT_KEY
  content: string
  /** The staff member trying it: the usage is theirs (PROMPT_PREVIEW), never the organization's. */
  actorId: number
  /** What the model's writing tools were called with: in a preview they write nothing, they're only listed. */
  toolCalls: { name: string, input: unknown }[]
}

const previewStorage = new AsyncLocalStorage<PromptPreview>()

/** Runs `fn` as a preview of `preview.content`: every `promptFor(preview.promptKey)` inside it answers the draft. */
export const withPromptPreview = <T>(preview: PromptPreview, fn: () => Promise<T>) => previewStorage.run(preview, fn)

/** The preview being run, if any: what metering and the side effects of a preview look at. */
export const currentPromptPreview = () => previewStorage.getStore()

// Every model call reads it: an activation shows on this instance at once (the cache is cleared), on the others within this
const CACHE_MS = 30_000

const cache = new Map<string, { content: Promise<string | null>, until: number }>()

/** The staff's version in use for `organizationId` (its own, else the global one); null: the code's default. */
const activeContent = (promptKey: AI_PROMPT_KEY, organizationId: number | null) => {
  const cacheKey = `${promptKey}:${organizationId ?? "global"}`
  const now = Date.now()
  const cached = cache.get(cacheKey)
  if (cached && cached.until > now) {
    return cached.content
  }

  const table = aiPromptVersionsTable
  // outside any transaction, like the model call it's for
  const content = drizzle
    .select({ organizationId: table.organizationId, content: table.content })
    .from(table)
    .where(and(
      eq(table.promptKey, promptKey),
      eq(table.active, true),
      organizationId === null ? isNull(table.organizationId) : or(isNull(table.organizationId), eq(table.organizationId, organizationId)),
    ))
    .then(rows => (rows.find(row => row.organizationId !== null) ?? rows[0])?.content ?? null)
  content.catch(() => cache.delete(cacheKey))
  cache.set(cacheKey, { content, until: now + CACHE_MS })
  return content
}

/**
 * The system prompt to send for `promptKey` in `organizationId` (null: no organization yet): the draft being
 * previewed, else the organization's version in use, else the global one, else `fallback` (the code's).
 * A failed read falls back too: a prompt must never stop a model call.
 */
export const promptFor = async(promptKey: AI_PROMPT_KEY, organizationId: number | null, fallback: string) => {
  const preview = currentPromptPreview()
  if (preview?.promptKey === promptKey) {
    return preview.content
  }
  try {
    return await activeContent(promptKey, organizationId) ?? fallback
  } catch (error) {
    console.error(`Reading the ${promptKey} prompt failed`, error)
    return fallback
  }
}

/** Forgets the cached prompts: an activation or a reset applies to the next call. */
export const clearPromptCache = () => cache.clear()
