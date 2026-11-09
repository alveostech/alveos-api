import { randomUUID } from "crypto"
import { creationDraftFilesBucket } from "./files"
import { confirmDocument } from "$domains/knowledge/documentDrafts"
import { documentsBucket } from "$domains/knowledge/items"
import type { KnowledgeSpace } from "$domains/knowledge/space"
import { ASSISTANT_FILE_STATUS } from "$types/assistant"
import { KNOWLEDGE_DOCUMENT_STATUS, KNOWLEDGE_ITEM_TYPE } from "$types/knowledge"
import { TRANSCRIPTION_STATUS } from "$types/transcriptions"
import service from "$utils/service"
import { isRecording } from "$utils/transcription"

const creationDraftFilesService = service("creationDraftFiles")
const knowledgeItemsService = service("knowledgeItems")
const transcriptionsService = service("transcriptions")

/**
 * The draft's uploaded files become documents at the root of `space`, copied to the knowledge bucket and
 * indexed like any upload. A recording already transcribed keeps its transcription (moved to the space's
 * organization, off the draft); one that isn't is transcribed again from its copy. The draft's own copies are deleted after.
 * A file that can't be copied is left out and logged. Resolves to how many documents were created.
 */
export const draftFilesToKnowledge = async({ draftId, space, authorId }: { draftId: number, space: KnowledgeSpace, authorId: number }) => {
  const files = await creationDraftFilesService.list({
    where: { draftId, status: { ne: ASSISTANT_FILE_STATUS.PENDING } },
    with: { transcription: { columns: { id: true, status: true } } },
    orderBy: { id: "asc" },
  })

  let created = 0
  for (const file of files) {
    const s3Key = documentsBucket.key(space.organizationId, randomUUID())
    try {
      await documentsBucket.bucket.copyFrom(creationDraftFilesBucket.bucket, file.s3Key, s3Key)
    } catch (error) {
      console.error(`Draft file ${file.id} not copied to the knowledge base`, error)
      continue
    }

    const transcribed = isRecording(file) && file.transcription?.status === TRANSCRIPTION_STATUS.DONE ? file.transcription : null
    const item = await knowledgeItemsService.insert({
      ...space,
      folderId: null,
      type: KNOWLEDGE_ITEM_TYPE.DOCUMENT,
      title: file.fileName,
      authorId,
      s3Key,
      mimeType: file.mimeType,
      size: file.size,
      durationSeconds: file.durationSeconds,
      documentStatus: transcribed ? KNOWLEDGE_DOCUMENT_STATUS.READY : KNOWLEDGE_DOCUMENT_STATUS.PENDING,
      transcriptionId: transcribed?.id ?? null,
    })
    if (transcribed) {
      // off the draft too: deleting the draft would delete it with itself
      await transcriptionsService.update(transcribed.id, { organizationId: space.organizationId, creationDraftId: null })
    } else {
      await confirmDocument({ ...item, s3Key, mimeType: file.mimeType })
    }
    created++
  }

  for (const { s3Key } of files) {
    await creationDraftFilesBucket.bucket.deleteObject(s3Key).catch((error: unknown) => {
      console.error(`Draft file ${s3Key} not deleted`, error)
    })
  }
  return created
}
