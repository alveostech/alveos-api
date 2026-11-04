import { createHash } from "crypto"
import mammoth from "mammoth"
import { parse, type HTMLElement } from "node-html-parser"
import { extractText as extractPdfText, getDocumentProxy } from "unpdf"
import { KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import type { KnowledgeItemSchema } from "$schemas"
import S3 from "$utils/S3"

const documentsBucket = S3("knowledgeDocuments")

// Past this, the rest of the text isn't indexed, so one huge file can't hold up the whole queue (~125k tokens)
const MAX_INDEXED_TEXT_LENGTH = 500_000

/** A failure that retrying won't fix (unreadable file, no text): the item becomes FAILED with this message. */
export class PermanentIndexError extends Error {}

/**
 * An item's text as Markdown-ish plain text: `#` headings (which chunking follows) and paragraphs
 * separated by blank lines. The title stays apart: chunking puts it in front of every chunk.
 */
export type ExtractedText = { title: string, body: string }

/** Consistent line endings, one space between words, at most one blank line in a row, capped in length. */
export const normalizeText = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_INDEXED_TEXT_LENGTH)

/**
 * What decides whether an item needs embedding again: same text with the same `settings` (embedding
 * model, chunking version), same chunks. A new model or chunking changes every hash.
 */
export const hashText = ({ title, body }: ExtractedText, settings: string) =>
  createHash("sha256").update(`${settings}\n${title}\n\n${body}`).digest("hex")

/** DOCX → HTML (mammoth) → headings, paragraphs, list items and table rows, in document order. */
const htmlToText = (html: string) => {
  const blocks: string[] = []
  const walk = (element: HTMLElement) => {
    for (const child of element.childNodes) {
      if (!("tagName" in child) || !child.tagName) {
        continue
      }
      const node = child as HTMLElement
      const tag = node.tagName.toLowerCase()
      const heading = /^h([1-6])$/.exec(tag)
      if (heading) {
        blocks.push(`${"#".repeat(Number(heading[1]))} ${node.text}`)
      } else if (tag === "li") {
        blocks.push(`- ${node.text}`)
      } else if (tag === "tr") {
        blocks.push(node.querySelectorAll("td, th").map(cell => cell.text.trim()).join(" | "))
      } else if (tag === "p") {
        blocks.push(node.text)
      } else {
        walk(node)
      }
    }
  }
  walk(parse(html))
  return blocks.join("\n\n")
}

const extractDocumentText = async(item: KnowledgeItemSchema) => {
  if (!item.s3Key || !item.mimeType) {
    throw new PermanentIndexError("The document has no file")
  }

  const object = await documentsBucket.bucket.getObject(item.s3Key).catch((error: unknown) => {
    if (error instanceof Error && error.name === "NoSuchKey") {
      throw new PermanentIndexError("The document's file is missing")
    }
    throw error
  })
  if (!object.Body) {
    throw new PermanentIndexError("The document's file is empty")
  }
  return fileText(await object.Body.transformToByteArray(), item.mimeType)
}

/** A file's text: PDF (text layer), Word, plain text or Markdown. Throws `PermanentIndexError` for anything else. */
export const fileText = async(bytes: Uint8Array, mimeType: string) => {
  switch (mimeType) {
    case "application/pdf": {
      let pages: string[]
      try {
        pages = (await extractPdfText(await getDocumentProxy(bytes), { mergePages: false })).text
      } catch {
        throw new PermanentIndexError("The PDF can't be read")
      }
      const text = pages.join("\n\n")
      if (!text.trim()) {
        throw new PermanentIndexError("The PDF has no text layer (scanned?): scanned documents can't be searched yet")
      }
      return text
    }
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
      try {
        const { value } = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) })
        return htmlToText(value)
      } catch {
        throw new PermanentIndexError("The Word document can't be read")
      }
    }
    case "text/plain":
    case "text/markdown":
      return new TextDecoder().decode(bytes)
    default:
      throw new PermanentIndexError(`Files of type ${mimeType} can't be read`)
  }
}

/**
 * The normalized text of an article (its Markdown) or a document (its file's text). Throws
 * `PermanentIndexError` when the item can never produce text; any other error is worth retrying.
 */
export const extractText = async(item: KnowledgeItemSchema): Promise<ExtractedText> => {
  let body: string
  switch (item.type) {
    case KNOWLEDGE_ITEM_TYPE.ARTICLE:
      body = item.content ?? ""
      break
    case KNOWLEDGE_ITEM_TYPE.DOCUMENT:
      body = await extractDocumentText(item)
      break
    default:
      throw new PermanentIndexError(`Items of type ${item.type} can't be indexed yet`)
  }

  const text = { title: normalizeText(item.title), body: normalizeText(body) }
  if (!text.body) {
    throw new PermanentIndexError("The item has no text to index")
  }
  return text
}
