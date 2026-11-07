import type { Transcriber } from "."
import { TRANSCRIPTION_PROVIDER } from "$types/transcriptions"

const LINE_EVERY_SECONDS = 20

/**
 * Local development and tests: no AWS. Done at the first check (a few seconds, so "transcribing" shows),
 * with placeholder lines across the declared duration from two alternating speakers. The text says
 * nothing about the recording, so nothing can be made up from it.
 */
export const mockTranscriber: Transcriber = {
  provider: TRANSCRIPTION_PROVIDER.MOCK,
  modelId: "mock-transcriber",
  pollSeconds: 3,
  start: async media => `mock-${media.id}`,
  check: async media => ({
    state: "done",
    result: {
      language: null,
      durationSeconds: media.durationSeconds,
      lines: Array.from({ length: Math.max(1, Math.ceil(media.durationSeconds / LINE_EVERY_SECONDS)) }, (_, index) => ({
        at: index * LINE_EVERY_SECONDS,
        speaker: `spk_${index % 2}`,
        text: `Transcription not available yet: example line ${index + 1}`,
      })),
    },
  }),
  cleanup: async() => {},
}
