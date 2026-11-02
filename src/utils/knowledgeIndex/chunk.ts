import type { ExtractedText } from "./extractText"

// Token counts are estimated at ~4 characters per token: close enough to size chunks, no tokenizer needed
const CHARS_PER_TOKEN = 4
const CHUNK_TOKENS = 500
const OVERLAP_TOKENS = 50
const MAX_CHUNK_CHARS = CHUNK_TOKENS * CHARS_PER_TOKEN
const OVERLAP_CHARS = OVERLAP_TOKENS * CHARS_PER_TOKEN

const HEADING_SEPARATOR = " › "

// Bump on any change to how text is chunked: every item's hash changes, so the worker re-indexes them all
export const CHUNKING_VERSION = 1

export type Chunk = {
  position: number
  /** e.g. "Travel policy › Reimbursements", null before the first heading */
  headingPath: string | null
  /** The original passage, stored for snippets. */
  text: string
  /** What gets embedded: the item title and heading path in front, so the passage makes sense on its own. */
  embeddedText: string
}

type Section = { headingPath: string | null, paragraphs: string[] }

/** Splits Markdown-ish text into sections at its `#` headings (outside code fences), each with its paragraphs. */
const toSections = (body: string): Section[] => {
  const sections: Section[] = []
  const headings: string[] = []
  let current: Section = { headingPath: null, paragraphs: [] }
  let paragraph: string[] = []
  let inFence = false

  const endParagraph = () => {
    if (paragraph.length > 0) {
      current.paragraphs.push(paragraph.join("\n"))
      paragraph = []
    }
  }

  for (const line of body.split("\n")) {
    if (line.trimStart().startsWith("```")) {
      inFence = !inFence
    }
    const heading = inFence ? null : /^(#{1,6}) +(.+)$/.exec(line)
    if (heading?.[1] && heading[2]) {
      endParagraph()
      sections.push(current)
      // a heading replaces the ones at its level and below
      headings.splice(heading[1].length - 1, Infinity, heading[2].trim())
      current = { headingPath: headings.filter(Boolean).join(HEADING_SEPARATOR), paragraphs: [] }
    } else if (!inFence && line.trim() === "") {
      endParagraph()
    } else {
      paragraph.push(line)
    }
  }
  endParagraph()
  sections.push(current)

  return sections.filter(section => section.paragraphs.length > 0)
}

/** Pieces of at most `MAX_CHUNK_CHARS`: the paragraph whole if it fits, else its sentences, else hard cuts. */
const splitLongParagraph = (paragraph: string): string[] => {
  if (paragraph.length <= MAX_CHUNK_CHARS) {
    return [paragraph]
  }
  return paragraph
    .split(/(?<=[.!?;:])\s+/)
    .flatMap(sentence => {
      const pieces: string[] = []
      for (let start = 0; start < sentence.length; start += MAX_CHUNK_CHARS) {
        pieces.push(sentence.slice(start, start + MAX_CHUNK_CHARS))
      }
      return pieces
    })
}

/** The end of a chunk to repeat at the start of the next one, cut at a word boundary. */
const overlapTail = (text: string) => {
  if (text.length <= OVERLAP_CHARS) {
    return text
  }
  const tail = text.slice(-OVERLAP_CHARS)
  const firstSpace = tail.search(/\s/)
  return firstSpace === -1 ? tail : tail.slice(firstSpace + 1)
}

/** Packs a section's paragraphs into chunks of about `CHUNK_TOKENS`, each overlapping the previous one. */
const chunkSection = (paragraphs: string[]) => {
  const pieces = paragraphs.flatMap(splitLongParagraph)
  const chunks: string[] = []
  let current = ""

  for (const piece of pieces) {
    if (!current) {
      current = piece
    } else if (current.length + 2 + piece.length <= MAX_CHUNK_CHARS) {
      current = `${current}\n\n${piece}`
    } else {
      chunks.push(current)
      current = `${overlapTail(current)}\n\n${piece}`
    }
  }
  if (current) {
    chunks.push(current)
  }
  return chunks
}

/** The chunks of an item, in order. */
export const chunkText = ({ title, body }: ExtractedText): Chunk[] =>
  toSections(body)
    .flatMap(({ headingPath, paragraphs }) => chunkSection(paragraphs).map(text => ({ headingPath, text })))
    .map(({ headingPath, text }, position) => ({
      position,
      headingPath,
      text,
      embeddedText: `${[title, headingPath].filter(Boolean).join(HEADING_SEPARATOR)}\n\n${text}`,
    }))
