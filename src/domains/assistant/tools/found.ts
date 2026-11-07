import type { AssistantIssueLink, AssistantKnowledgeSource } from "$types/assistant"

/**
 * What the tools found while Alvy answered, to go with the answer: the knowledge items it can cite, numbered
 * as the tools showed them ([1], [2]…), and the issues whose keys the app links in the answer.
 */
export type Found = {
  sources: AssistantKnowledgeSource[]
  links: Map<string, AssistantIssueLink>
}

export const createFound = (): Found => ({ sources: [], links: new Map() })

/** A knowledge item a tool showed: numbered once, with the passages it came with (merged when shown again). */
export const addSource = (found: Found, item: Omit<AssistantKnowledgeSource, "number">) => {
  const existing = found.sources.find(source => source.id === item.id)
  if (existing) {
    const known = new Set(existing.snippets.map(snippet => snippet.text))
    existing.snippets.push(...item.snippets.filter(snippet => !known.has(snippet.text)))
    return existing.number
  }
  const number = found.sources.length + 1
  found.sources.push({ ...item, number })
  return number
}

/** An issue a tool showed, so its key becomes a link in the answer. */
export const addIssueLink = (found: Found, key: string, issueId: number) => {
  found.links.set(key, { key, issueId })
}
