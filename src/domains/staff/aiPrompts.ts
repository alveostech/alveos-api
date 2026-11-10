import { ASSISTANT_SYSTEM_PROMPT } from "$domains/assistant/askAssistant"
import { assistantToolNames } from "$domains/assistant/tools"
import { ORGANIZATION_SYSTEM_PROMPT, PROJECT_SYSTEM_PROMPT } from "$domains/creationDrafts/prompts"
import { ISSUE_FROM_FILE_SYSTEM_PROMPT } from "$domains/creationDrafts/issueDrafts"
import { CREATION_SUMMARY_SYSTEM_PROMPT } from "$domains/creationDrafts/summary"
import { ARTICLE_SYSTEM_PROMPT } from "$domains/issues/createIssueArticleDraft"
import { REPLY_DRAFT_SYSTEM_PROMPT } from "$domains/issues/draftIssueReply"
import { SOURCE_REVIEW_SYSTEM_PROMPT } from "$domains/issues/sources"
import { DRAFT_SYSTEM_PROMPT } from "$domains/knowledge/documentDrafts"
import type { AiPromptVersionSchema } from "$schemas"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { SPEAKERS_SYSTEM_PROMPT } from "$utils/transcription/speakers"

/** What a preview of a prompt runs on: the real thing the production code would read. */
export enum AI_PROMPT_PREVIEW_TARGET {
  // an organization, one of its members (whose view Alvy answers from) and a question
  ASSISTANT_QUESTION = "ASSISTANT_QUESTION",
  ISSUE = "ISSUE",
  ISSUE_SOURCE = "ISSUE_SOURCE",
  TRANSCRIPTION = "TRANSCRIPTION",
  KNOWLEDGE_DOCUMENT = "KNOWLEDGE_DOCUMENT",
  // an organization's or a project's creation draft, with an optional new message
  CREATION_DRAFT = "CREATION_DRAFT",
  // an issue's creation draft and the file it reads
  ISSUE_DRAFT = "ISSUE_DRAFT",
}

type AiPromptDefinition = {
  /** The prompt in the code: what's sent while no version is in use. */
  defaultContent: string
  /** `{{name}}`s the code fills in before sending: a version without one of them loses that part. */
  placeholders: string[]
  /** The tools the model gets with it, by name: a version naming another one points to nothing. */
  tools: () => string[]
  preview: AI_PROMPT_PREVIEW_TARGET
  /** Whether the code reads the answer as JSON: its shape is then enforced by the request, not the prompt. */
  json: boolean
}

export const AI_PROMPTS: Record<AI_PROMPT_KEY, AiPromptDefinition> = {
  [AI_PROMPT_KEY.ASSISTANT]: { defaultContent: ASSISTANT_SYSTEM_PROMPT, placeholders: [], tools: assistantToolNames, preview: AI_PROMPT_PREVIEW_TARGET.ASSISTANT_QUESTION, json: false },
  [AI_PROMPT_KEY.REPLY_DRAFT]: { defaultContent: REPLY_DRAFT_SYSTEM_PROMPT, placeholders: [], tools: () => [], preview: AI_PROMPT_PREVIEW_TARGET.ISSUE, json: false },
  [AI_PROMPT_KEY.ISSUE_ARTICLE_DRAFT]: { defaultContent: ARTICLE_SYSTEM_PROMPT, placeholders: [], tools: () => [], preview: AI_PROMPT_PREVIEW_TARGET.ISSUE, json: true },
  [AI_PROMPT_KEY.DOCUMENT_ARTICLE_DRAFT]: { defaultContent: DRAFT_SYSTEM_PROMPT, placeholders: [], tools: () => [], preview: AI_PROMPT_PREVIEW_TARGET.KNOWLEDGE_DOCUMENT, json: true },
  [AI_PROMPT_KEY.SOURCE_REVIEW]: { defaultContent: SOURCE_REVIEW_SYSTEM_PROMPT, placeholders: [], tools: () => [], preview: AI_PROMPT_PREVIEW_TARGET.ISSUE_SOURCE, json: true },
  [AI_PROMPT_KEY.TRANSCRIPTION_SPEAKERS]: { defaultContent: SPEAKERS_SYSTEM_PROMPT, placeholders: [], tools: () => [], preview: AI_PROMPT_PREVIEW_TARGET.TRANSCRIPTION, json: true },
  [AI_PROMPT_KEY.ORGANIZATION_CREATION]: { defaultContent: ORGANIZATION_SYSTEM_PROMPT, placeholders: ["language"], tools: () => ["update_proposal"], preview: AI_PROMPT_PREVIEW_TARGET.CREATION_DRAFT, json: false },
  [AI_PROMPT_KEY.PROJECT_CREATION]: { defaultContent: PROJECT_SYSTEM_PROMPT, placeholders: ["language"], tools: () => ["update_proposal"], preview: AI_PROMPT_PREVIEW_TARGET.CREATION_DRAFT, json: false },
  [AI_PROMPT_KEY.ISSUE_FROM_FILE]: { defaultContent: ISSUE_FROM_FILE_SYSTEM_PROMPT, placeholders: [], tools: () => [], preview: AI_PROMPT_PREVIEW_TARGET.ISSUE_DRAFT, json: true },
  [AI_PROMPT_KEY.CREATION_SUMMARY]: {
    defaultContent: CREATION_SUMMARY_SYSTEM_PROMPT,
    placeholders: ["subject", "parts", "language", "titleHint"],
    tools: () => [],
    preview: AI_PROMPT_PREVIEW_TARGET.CREATION_DRAFT,
    json: true,
  },
}

export enum AI_PROMPT_WARNING {
  // a `{{name}}` the code fills in is gone: that part of the prompt is lost
  MISSING_PLACEHOLDER = "MISSING_PLACEHOLDER",
  // a `{{name}}` the code doesn't fill in: the model reads it as it is
  UNKNOWN_PLACEHOLDER = "UNKNOWN_PLACEHOLDER",
  // a tool the default tells the model about isn't mentioned any more: it may stop using it
  MISSING_TOOL = "MISSING_TOOL",
  // a tool-like name no tool has: the model would call nothing
  UNKNOWN_TOOL = "UNKNOWN_TOOL",
  // Alvy: no `[n]` citation left, so its answers may stop citing the knowledge base the app shows under them
  MISSING_CITATIONS = "MISSING_CITATIONS",
  // Alvy: no issue key (e.g. SUP-12) left, so its answers may stop naming issues in the form the app links
  MISSING_ISSUE_KEYS = "MISSING_ISSUE_KEYS",
}

export type AiPromptWarning = { code: AI_PROMPT_WARNING, value: string | null }

const PLACEHOLDER = /\{\{(\w+)\}\}/g
// snake_case names starting like the tools do: what the model would take for a tool
const TOOL_LIKE = /\b(?:get|list|search|read|propose|update|create)_[a-z]+(?:_[a-z]+)*\b/g
const CITATION = /\[\d+\]/
const ISSUE_KEY = /\b[A-Z][A-Z0-9]{1,9}-\d+\b/

/**
 * What may go wrong with `content` as the prompt `promptKey`: they don't stop it being saved, the staff
 * decides. Compared with the code's default, so only what the default relies on is checked.
 */
export const promptWarnings = (promptKey: AI_PROMPT_KEY, content: string): AiPromptWarning[] => {
  const { defaultContent, placeholders, tools } = AI_PROMPTS[promptKey]
  const warnings: AiPromptWarning[] = []
  const used = new Set([...content.matchAll(PLACEHOLDER)].map(match => match[1] ?? ""))
  for (const name of placeholders) {
    if (!used.has(name)) {
      warnings.push({ code: AI_PROMPT_WARNING.MISSING_PLACEHOLDER, value: name })
    }
  }
  for (const name of used) {
    if (!placeholders.includes(name)) {
      warnings.push({ code: AI_PROMPT_WARNING.UNKNOWN_PLACEHOLDER, value: name })
    }
  }

  const toolNames = tools()
  const mentioned = new Set(content.match(TOOL_LIKE) ?? [])
  for (const name of new Set(defaultContent.match(TOOL_LIKE) ?? [])) {
    if (toolNames.includes(name) && !mentioned.has(name)) {
      warnings.push({ code: AI_PROMPT_WARNING.MISSING_TOOL, value: name })
    }
  }
  for (const name of mentioned) {
    if (!toolNames.includes(name)) {
      warnings.push({ code: AI_PROMPT_WARNING.UNKNOWN_TOOL, value: name })
    }
  }

  if (promptKey === AI_PROMPT_KEY.ASSISTANT) {
    if (!CITATION.test(content)) {
      warnings.push({ code: AI_PROMPT_WARNING.MISSING_CITATIONS, value: null })
    }
    if (!ISSUE_KEY.test(content)) {
      warnings.push({ code: AI_PROMPT_WARNING.MISSING_ISSUE_KEYS, value: null })
    }
  }
  return warnings
}

export const AI_PROMPT_WARNING_SCHEMA = {
  type: "object",
  properties: {
    code: { type: "string", enum: Object.values(AI_PROMPT_WARNING) },
    // the placeholder or the tool it's about; null for the others
    value: { type: ["string", "null"] },
  },
  required: ["code", "value"],
  additionalProperties: false,
} as const

/** A version as the dashboard reads it, with its author. */
export const promptVersionView = (version: AiPromptVersionSchema & { author?: { id: number, name: string } | null }) => ({
  id: version.id,
  promptKey: version.promptKey,
  organizationId: version.organizationId,
  content: version.content,
  author: version.author ?? null,
  basedOnVersionId: version.basedOnVersionId,
  active: version.active,
  activatedAt: version.activatedAt?.toISOString() ?? null,
  previewedAt: version.previewedAt?.toISOString() ?? null,
  creationTimestamp: version.creationTimestamp.toISOString(),
})

export const AI_PROMPT_VERSION_SCHEMA = {
  type: "object",
  properties: {
    id: { type: "number" },
    promptKey: { type: "string", enum: Object.values(AI_PROMPT_KEY) },
    // null: the global prompt
    organizationId: { type: ["number", "null"] },
    content: { type: "string" },
    // null once their account is deleted
    author: {
      anyOf: [
        { type: "object", properties: { id: { type: "number" }, name: { type: "string" } }, required: ["id", "name"], additionalProperties: false },
        { type: "null" },
      ],
    },
    // the version it was written from; null: the code's default
    basedOnVersionId: { type: ["number", "null"] },
    // the one in use for its scope
    active: { type: "boolean" },
    activatedAt: { type: ["string", "null"], format: "date-time" },
    // it can be made the one in use only once previewed
    previewedAt: { type: ["string", "null"], format: "date-time" },
    creationTimestamp: { type: "string", format: "date-time" },
  },
  required: ["id", "promptKey", "organizationId", "content", "author", "basedOnVersionId", "active", "activatedAt", "previewedAt", "creationTimestamp"],
  additionalProperties: false,
} as const

/** The body fields naming a prompt and its scope: no organization is the global prompt. */
export const promptScopeProperties = {
  promptKey: { type: "string", enum: Object.values(AI_PROMPT_KEY) },
  organizationId: { type: "number" },
} as const
