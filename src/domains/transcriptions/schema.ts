// Shared by the domains whose files are transcribed (assistant, issues); no routes of its own

/** A speaker of a recording, for its uploader to name (`TranscriptSpeaker`). */
export const TRANSCRIPT_SPEAKER_SCHEMA = {
  type: "object",
  properties: {
    label: { type: "string" },
    hint: { type: "string" },
    suggestedName: { type: ["string", "null"] },
    name: { type: ["string", "null"] },
  },
  required: ["label", "hint", "suggestedName", "name"],
} as const
