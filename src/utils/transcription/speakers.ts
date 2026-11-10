import type { TranscriptionSchema } from "$schemas/TranscriptionsTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { TRANSCRIPTION_PROVIDER, TRANSCRIPTION_STATUS, type TranscriptLine, type TranscriptSpeaker } from "$types/transcriptions"
import { fail, ok } from "$utils/actionResult"
import { LlmUnavailableError, generateJson } from "$utils/llm"
import service from "$utils/service"
import { AI_PROMPT_KEY } from "$types/aiPrompts"
import { promptFor } from "$utils/prompts"

const transcriptionsService = service("transcriptions")

// ~40k tokens, as for a source: who speaks is clear well before the end of a long call
const MAX_TRANSCRIPT_LENGTH = 160_000
const MAX_HINT_LENGTH = 120
export const MAX_SPEAKER_NAME_LENGTH = 80

/** e.g. 75 → "01:15", 3725 → "1:02:05". */
export const formatTimestamp = (seconds: number) => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = Math.floor(seconds % 60)
  const pad = (value: number) => String(value).padStart(2, "0")
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`
}

/** The labels on the lines, in the order they first speak. */
const labelsOf = (lines: TranscriptLine[]) => [...new Set(lines.map(({ speaker }) => speaker))]

/** The name a speaker goes by: given, else suggested, else "Speaker N" (by when they first speak). */
export const speakerName = (speakers: TranscriptSpeaker[], label: string) => {
  const index = speakers.findIndex(speaker => speaker.label === label)
  const speaker = speakers[index]
  return speaker?.name ?? speaker?.suggestedName ?? `Speaker ${index === -1 ? label : index + 1}`
}

/** Without the model: each speaker hinted by a quote of their first line with something in it. */
export const quotedSpeakers = (lines: TranscriptLine[]): TranscriptSpeaker[] => labelsOf(lines).map(label => {
  const own = lines.filter(({ speaker }) => speaker === label)
  const text = (own.find(({ text }) => text.split(/\s+/).length >= 5) ?? own[0])?.text ?? ""
  return { label, hint: `“${text.length > MAX_HINT_LENGTH ? `${text.slice(0, MAX_HINT_LENGTH - 1)}…` : text}”`, suggestedName: null, name: null }
})

/** The speakers' system prompt in the code: the default the staff can replace (see `promptFor`). */
export const SPEAKERS_SYSTEM_PROMPT = `You help someone who uploaded a recording (a call, a meeting) tell its speakers apart, so they can name them.
The transcript labels each speaker (spk_0, spk_1, ...). For every label, write:
- "hint": a few words on who this speaker seems to be, by what they say, e.g. "the customer reporting the printer jam", "the support agent". At most 12 words, in the language of the transcript.
- "suggestedName": their name only if the transcript makes it clear (they introduce themselves, or are called by name); otherwise null. Never guess.`

const MODEL_SCHEMA = {
  type: "object",
  properties: {
    speakers: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          hint: { type: "string" },
          suggestedName: { type: ["string", "null"] },
        },
        required: ["label", "hint", "suggestedName"],
        additionalProperties: false,
      },
    },
  },
  required: ["speakers"],
  additionalProperties: false,
}

/**
 * Who the speakers of a finished transcript seem to be, for the uploader to name them: the model's hints
 * and names, falling back to quotes when it's off or doesn't answer (never failing the transcription).
 * A mock transcript says nothing, so it gets quotes without asking the model.
 */
export const suggestSpeakers = async(transcription: Pick<TranscriptionSchema, "organizationId" | "creationDraftId" | "uploaderId" | "provider">, lines: TranscriptLine[]) => {
  const fallback = quotedSpeakers(lines)
  if (transcription.provider === TRANSCRIPTION_PROVIDER.MOCK || fallback.length === 0) {
    return fallback
  }

  const transcript = lines.map(({ at, speaker, text }) => `[${formatTimestamp(at)}] ${speaker}: ${text}`).join("\n").slice(0, MAX_TRANSCRIPT_LENGTH)
  try {
    const answer = await generateJson<{ speakers: { label: string, hint: string, suggestedName: string | null }[] }>({
      system: await promptFor(AI_PROMPT_KEY.TRANSCRIPTION_SPEAKERS, transcription.organizationId, SPEAKERS_SYSTEM_PROMPT),
      prompt: `# Transcript\n\n${transcript}\n\n# Speakers to describe\n${fallback.map(({ label }) => `- ${label}`).join("\n")}`,
      usage: { organizationId: transcription.organizationId, creationDraftId: transcription.creationDraftId, userId: transcription.uploaderId, operation: AI_USAGE_OPERATION.TRANSCRIPTION },
      maxTokens: 2000,
    }, MODEL_SCHEMA)
    // only the labels on the lines, each once; a speaker the model skipped keeps its quote
    return fallback.map(speaker => {
      const suggested = answer.speakers.find(({ label }) => label === speaker.label)
      const hint = suggested?.hint.trim().slice(0, MAX_HINT_LENGTH)
      const name = suggested?.suggestedName?.trim().slice(0, MAX_SPEAKER_NAME_LENGTH)
      return { ...speaker, hint: hint || speaker.hint, suggestedName: name || null }
    })
  } catch (error) {
    if (!(error instanceof LlmUnavailableError)) {
      console.error("Suggesting a transcript's speakers failed", error)
    }
    return fallback
  }
}

/**
 * Sets the names of a finished transcription's speakers; a name left out stays as it is, null takes it
 * back to the suggestion. Owners check who may do it. 404 when it doesn't exist, 409 when it isn't done,
 * 400 for a label it doesn't have.
 */
export const nameTranscriptionSpeakers = async(transcriptionId: number, names: { label: string, name: string | null }[]) => {
  const transcription = await transcriptionsService.get(transcriptionId)
  if (!transcription) {
    return fail(404, `Transcription ${transcriptionId} not found`)
  }
  if (transcription.status !== TRANSCRIPTION_STATUS.DONE || !transcription.speakers) {
    return fail(409, "The recording hasn't been transcribed")
  }
  const unknown = names.find(({ label }) => !transcription.speakers?.some(speaker => speaker.label === label))
  if (unknown) {
    return fail(400, `The recording has no speaker ${unknown.label}`)
  }

  const speakers = transcription.speakers.map(speaker => {
    const given = names.find(({ label }) => label === speaker.label)
    return given ? { ...speaker, name: given.name?.trim().slice(0, MAX_SPEAKER_NAME_LENGTH) || null } : speaker
  })
  await transcriptionsService.update(transcriptionId, { speakers })
  return ok(speakers)
}

/** A finished transcript as the language model reads it: "[mm:ss] Name: text" per line. */
export const transcriptText = ({ lines, speakers }: Pick<TranscriptionSchema, "lines" | "speakers">) =>
  (lines ?? []).map(({ at, speaker, text }) => `[${formatTimestamp(at)}] ${speakerName(speakers ?? [], speaker)}: ${text}`).join("\n")
