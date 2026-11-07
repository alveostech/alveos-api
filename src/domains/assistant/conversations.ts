import { MAX_ASSISTANT_CONVERSATION_TITLE_LENGTH } from "$schemas/AssistantConversationsTable"
import { ASSISTANT_ACTION_STATUS, ASSISTANT_EXCHANGE_STATUS, type AssistantIssueLink, type AssistantKnowledgeSource } from "$types/assistant"
import { fail, ok } from "$utils/actionResult"
import { transaction } from "$utils/drizzle/transaction"
import service from "$utils/service"
import { MAX_CONVERSATION_ACTIONS } from "./actions"
import { MAX_CONVERSATION_FILES, assistantFilesBucket } from "./files"

const conversationsService = service("assistantConversations")
const exchangesService = service("assistantExchanges")
const assistantFilesService = service("assistantFiles")
const assistantActionsService = service("assistantActions")
const transcriptionsService = service("transcriptions")

type Owner = { userId: number, organizationId: number }

/** The person's own conversation in that organization, or null: someone else's isn't found either. */
export const findConversation = async({ userId, organizationId }: Owner, conversationId: number) => {
  const [conversation] = await conversationsService.list({ where: { id: conversationId, userId, organizationId }, limit: 1 })
  return conversation ?? null
}

/** One of the person's questions in that organization, or null: someone else's isn't found either. */
export const findExchange = async({ userId, organizationId }: Owner, exchangeId: number) => {
  const [exchange] = await exchangesService.list({ where: { id: exchangeId, conversation: { userId, organizationId } }, limit: 1 })
  return exchange ?? null
}

/** A conversation's title from its first question, on one line and cut to fit. */
export const titleFrom = (question: string) => {
  const line = question.replace(/\s+/g, " ").trim()
  return line.length > MAX_ASSISTANT_CONVERSATION_TITLE_LENGTH ? `${line.slice(0, MAX_ASSISTANT_CONVERSATION_TITLE_LENGTH - 1)}…` : line
}

/**
 * What Alvy remembers of a saved conversation for the next question: the answered exchanges, the files
 * shared so far and the actions proposed, read from the database rather than sent by the app.
 */
export const conversationMemory = async(conversationId: number) => {
  const exchanges = await exchangesService.list({
    where: { conversationId },
    with: { files: { columns: { id: true } }, actions: { columns: { id: true } } },
    orderBy: { id: "asc" },
  })
  return {
    history: exchanges.flatMap(({ question, answer, status }) => (status === ASSISTANT_EXCHANGE_STATUS.ANSWERED && answer !== null ? [{ question, answer }] : [])),
    fileIds: exchanges.flatMap(({ files }) => files.map(({ id }) => id)),
    actionIds: exchanges.flatMap(({ actions }) => actions.map(({ id }) => id)).slice(-MAX_CONVERSATION_ACTIONS),
  }
}

/** The files of a conversation's next question, as many as still fit after the earlier ones. */
export const withNewFiles = (earlier: number[], added: number[]) => [...earlier, ...added.filter(id => !earlier.includes(id))].slice(-MAX_CONVERSATION_FILES)

/**
 * Saves a question as it's asked, in a new conversation when there's none yet, and links the files sent
 * with it. The files must be new: ones already sent with another question aren't taken again.
 */
export const startExchange = async(owner: Owner, { conversationId, question, fileIds }: { conversationId: number | null, question: string, fileIds: number[] }) => {
  const taken = fileIds.length > 0
    ? await assistantFilesService.list({ where: { id: { in: fileIds }, exchangeId: { isNotNull: true } }, columns: { id: true }, limit: 1 })
    : []
  if (taken.length > 0) {
    return fail(409, `File ${taken[0]?.id} was already sent with another question`)
  }
  return ok(await transaction(async() => {
    const now = new Date()
    const conversation = conversationId === null
      ? await conversationsService.insert({ ...owner, title: titleFrom(question), creationTimestamp: now, updatedTimestamp: now })
      : await conversationsService.getOrFail(conversationId)
    if (conversationId !== null) {
      await conversationsService.update(conversationId, { updatedTimestamp: now })
    }
    const exchange = await exchangesService.insert({ conversationId: conversation.id, question })
    if (fileIds.length > 0) {
      await assistantFilesService.update(fileIds, { exchangeId: exchange.id })
    }
    return { conversation, exchange }
  }))
}

/** How the question ended: its answer, with the links and sources that go with it, or a failure. */
export const finishExchange = (exchangeId: number, answer: { answer: string, links: AssistantIssueLink[], sources: AssistantKnowledgeSource[] } | null) =>
  exchangesService.update(exchangeId, answer
    ? { status: ASSISTANT_EXCHANGE_STATUS.ANSWERED, answer: answer.answer, links: answer.links, sources: answer.sources }
    : { status: ASSISTANT_EXCHANGE_STATUS.FAILED })

/**
 * Deletes a conversation with its files (S3 objects too, after the rows: a leftover object is harmless,
 * a row without its object isn't). Actions still proposed are dismissed; what was done stays.
 */
export const deleteConversation = async(owner: Owner, conversationId: number) => {
  const conversation = await findConversation(owner, conversationId)
  if (!conversation) {
    return fail(404, `Conversation ${conversationId} not found`)
  }
  const inConversation = { exchange: { conversationId } }
  const files = await assistantFilesService.list({ where: inConversation, columns: { id: true, s3Key: true, transcriptionId: true } })
  const transcriptionIds = files.flatMap(({ transcriptionId }) => transcriptionId ?? [])
  await transaction(async() => {
    const proposed = await assistantActionsService.list({ where: { ...inConversation, status: ASSISTANT_ACTION_STATUS.PROPOSED }, columns: { id: true } })
    if (proposed.length > 0) {
      await assistantActionsService.update(proposed.map(({ id }) => id), { status: ASSISTANT_ACTION_STATUS.DISMISSED, resolvedTimestamp: new Date() })
    }
    if (files.length > 0) {
      await assistantFilesService.delete(files.map(({ id }) => id))
    }
    // a transcription still running is dropped by its job once it finds it gone
    if (transcriptionIds.length > 0) {
      await transcriptionsService.delete(transcriptionIds)
    }
    await conversationsService.delete(conversationId)
  })
  await Promise.all(files.map(({ s3Key }) => assistantFilesBucket.bucket.deleteObject(s3Key).catch((error: unknown) => {
    console.error(`Could not delete the assistant file ${s3Key}`, error)
  })))
  return ok({ id: conversationId })
}
