import type { Transcriber } from "."
import { awsTranscriber } from "./aws"
import { mockTranscriber } from "./mock"
import env from "$env"
import { TRANSCRIPTION_PROVIDER } from "$types/transcriptions"

/** The provider a transcription was started with: the one that checks it until it's over. */
export const transcriberFor = (provider: TRANSCRIPTION_PROVIDER): Transcriber => {
  switch (provider) {
    case TRANSCRIPTION_PROVIDER.MOCK:
      return mockTranscriber
    case TRANSCRIPTION_PROVIDER.AWS_TRANSCRIBE:
      return awsTranscriber()
  }
}

/** The provider new transcriptions start with (`TRANSCRIBER`). */
export const currentTranscriptionProvider = () =>
  env.TRANSCRIBER === "aws" ? TRANSCRIPTION_PROVIDER.AWS_TRANSCRIBE : TRANSCRIPTION_PROVIDER.MOCK
