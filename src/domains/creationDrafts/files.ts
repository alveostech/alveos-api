import type { TranscriptionSchema } from "$schemas/TranscriptionsTable"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { MAX_MODEL_TEXT_LENGTH, UnreadableFileError, readFileForModel } from "$utils/fileForModel"
import type { LlmImage } from "$utils/llm"
import S3 from "$utils/S3"
import service from "$utils/service"

export const creationDraftFilesBucket = S3("creationDraftFiles")

const creationDraftFilesService = service("creationDraftFiles")

// every file is read again with each message: a few documents, not a whole archive
export const MAX_DRAFT_FILES = 10
// an issue draft's one file: read to fill in the form, deleted once the issue is created
export const MAX_ISSUE_DRAFT_FILES = 1

export const CREATION_DRAFT_FILE_COLUMNS = { id: true, fileName: true, mimeType: true, size: true, status: true, durationSeconds: true, creationTimestamp: true } as const

/** When a recording's transcription is over: its files still TRANSCRIBING become READY or FAILED. Hearing it twice is harmless. */
export const creationDraftFileTranscribed = async(transcription: TranscriptionSchema) => {
  const files = await creationDraftFilesService.list({ where: { transcriptionId: transcription.id, status: ASSISTANT_FILE_STATUS.TRANSCRIBING }, columns: { id: true } })
  if (files.length === 0) {
    return
  }
  const done = transcription.status === TRANSCRIPTION_STATUS.DONE
  await creationDraftFilesService.update(files.map(({ id }) => id), done
    ? { status: ASSISTANT_FILE_STATUS.READY, durationSeconds: transcription.durationSeconds }
    : { status: ASSISTANT_FILE_STATUS.FAILED })
}

/**
 * The draft's uploaded files as the model reads them: each one's text (shortened so they fit together),
 * or the image itself. A file that can't be read, or isn't ready yet, is named with why, never guessed at.
 */
export const draftFilesForModel = async(draftId: number) => {
  const files = await creationDraftFilesService.list({
    where: { draftId, status: { ne: ASSISTANT_FILE_STATUS.PENDING } },
    orderBy: { id: "asc" },
  })
  const textBudget = Math.floor(MAX_MODEL_TEXT_LENGTH / Math.max(files.length, 1))
  const sections: string[] = []
  const images: LlmImage[] = []

  for (const file of files) {
    const heading = `## File ${file.id}: ${file.fileName}`
    if (file.status === ASSISTANT_FILE_STATUS.TRANSCRIBING) {
      sections.push(`${heading}\n\n(a recording still being transcribed: its content isn't known yet)`)
      continue
    }
    if (file.status === ASSISTANT_FILE_STATUS.FAILED) {
      sections.push(`${heading}\n\n(a recording that couldn't be transcribed: its content is unknown)`)
      continue
    }
    try {
      const read = await readFileForModel(file, creationDraftFilesBucket.bucket)
      if ("image" in read) {
        images.push(read.image)
        sections.push(`${heading}\n\n(image ${images.length} of those shown before this text)`)
      } else if ("text" in read) {
        const text = read.text.length > textBudget ? `${read.text.slice(0, textBudget)}\n\n(shortened)` : read.text
        sections.push(`${heading}\n\n${text}`)
      } else {
        sections.push(`${heading}\n\n(a recording whose transcript isn't available: don't make anything up from it)`)
      }
    } catch (error) {
      if (!(error instanceof UnreadableFileError)) {
        throw error
      }
      sections.push(`${heading}\n\n(can't be read: ${error.message})`)
    }
  }

  return { text: sections.join("\n\n"), images }
}
