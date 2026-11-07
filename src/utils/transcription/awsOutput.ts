import type { TranscriptLine } from "$types/transcriptions"

/** The part of Amazon Transcribe's output JSON read here (with speaker labels on). */
export type AwsTranscriptOutput = {
  results: {
    items: {
      type: "pronunciation" | "punctuation"
      alternatives: { content: string }[]
      // pronunciations only, in seconds as strings
      start_time?: string
      end_time?: string
      // on every item in recent outputs; older ones only have it in speaker_labels
      speaker_label?: string
    }[]
    speaker_labels?: {
      segments: { items: { start_time: string, speaker_label: string }[] }[]
    }
  }
}

// a line closes at the end of its second sentence, or of a shorter one once it's this long
const SENTENCES_PER_LINE = 2
const SOFT_LINE_LENGTH = 300
// past this with no sentence ending (no punctuation), a line closes at the next word anyway
const HARD_LINE_LENGTH = 600
const SENTENCE_END = /[.?!…]$/

const UNKNOWN_SPEAKER = "spk_0"

/**
 * Amazon Transcribe's words as transcript lines: a line per turn of a speaker, cut into about two
 * sentences each, starting at its first word (whole seconds). Punctuation sticks to the word before it.
 */
export const linesFromAwsOutput = (output: AwsTranscriptOutput): TranscriptLine[] => {
  const { items, speaker_labels } = output.results
  // older outputs: the speaker of each word, by its start time
  const speakerAt = new Map(speaker_labels?.segments.flatMap(segment => segment.items.map(item => [item.start_time, item.speaker_label] as const)) ?? [])

  const lines: TranscriptLine[] = []
  let line: (TranscriptLine & { sentences: number }) | null = null
  const close = () => {
    if (line?.text) {
      lines.push({ at: line.at, speaker: line.speaker, text: line.text })
    }
    line = null
  }

  for (const item of items) {
    const content = item.alternatives[0]?.content ?? ""
    if (!content) {
      continue
    }
    if (item.type === "punctuation") {
      if (line) {
        line.text += content
        if (SENTENCE_END.test(content)) {
          line.sentences++
          if (line.sentences >= SENTENCES_PER_LINE || line.text.length >= SOFT_LINE_LENGTH) {
            close()
          }
        }
      }
      continue
    }

    const current: TranscriptLine | null = line
    const speaker: string = item.speaker_label ?? (item.start_time ? speakerAt.get(item.start_time) : undefined) ?? current?.speaker ?? UNKNOWN_SPEAKER
    if (line && (line.speaker !== speaker || line.text.length >= HARD_LINE_LENGTH)) {
      close()
    }
    if (!line) {
      line = { at: Math.floor(Number(item.start_time ?? 0)), speaker, text: content, sentences: 0 }
    } else {
      line.text += ` ${content}`
    }
  }
  close()

  return lines
}

/** How long the recording is, as far as its words go: the end of the last one, in whole seconds. */
export const durationFromAwsOutput = (output: AwsTranscriptOutput) =>
  Math.ceil(Math.max(0, ...output.results.items.map(item => Number(item.end_time ?? 0))))
