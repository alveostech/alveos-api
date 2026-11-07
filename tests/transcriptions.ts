import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import { and, eq } from "drizzle-orm"
import { runTranscription } from "$jobs/transcriptions"
import { aiUsageTable } from "$schemas"
import type { NewTranscriptionSchema } from "$schemas/TranscriptionsTable"
import { AI_USAGE_OPERATION } from "$types/aiUsage"
import { TRANSCRIPTION_FAILURE, TRANSCRIPTION_PROVIDER, TRANSCRIPTION_SOURCE, TRANSCRIPTION_STATUS, type TranscriptSpeaker } from "$types/transcriptions"
import { drizzle, postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { type Transcriber, UnreadableMediaError } from "$utils/transcription"
import { type AwsTranscriptOutput, durationFromAwsOutput, linesFromAwsOutput } from "$utils/transcription/awsOutput"
import { mockTranscriber } from "$utils/transcription/mock"
import { nameTranscriptionSpeakers, quotedSpeakers, speakerName, transcriptText } from "$utils/transcription/speakers"
import { createOrganizationFixture } from "./_fixtures"

const transcriptionsService = service("transcriptions")

const word = (content: string, start: number, speaker?: string) => ({
  type: "pronunciation" as const,
  alternatives: [{ content }],
  start_time: start.toFixed(2),
  end_time: (start + 0.4).toFixed(2),
  ...speaker ? { speaker_label: speaker } : {},
})
const mark = (content: string) => ({ type: "punctuation" as const, alternatives: [{ content }] })

void describe("transcript lines from Amazon Transcribe's output", () => {
  void it("starts a line per turn of a speaker, at its first word, punctuation stuck to the word before", () => {
    const output: AwsTranscriptOutput = {
      results: {
        items: [
          word("Hello", 0.6, "spk_0"), mark(","), word("Marco", 1.1, "spk_0"), mark("."),
          word("Hi", 3.9, "spk_1"), mark("!"),
          word("The", 5.2, "spk_0"), word("printer", 5.6, "spk_0"), word("jams", 6.1, "spk_0"), mark("?"),
        ],
      },
    }
    assert.deepStrictEqual(linesFromAwsOutput(output), [
      { at: 0, speaker: "spk_0", text: "Hello, Marco." },
      { at: 3, speaker: "spk_1", text: "Hi!" },
      { at: 5, speaker: "spk_0", text: "The printer jams?" },
    ])
    assert.strictEqual(durationFromAwsOutput(output), 7)
  })

  void it("cuts a long turn every two sentences", () => {
    const output: AwsTranscriptOutput = {
      results: { items: [word("One", 0, "spk_0"), mark("."), word("Two", 2, "spk_0"), mark("."), word("Three", 4, "spk_0"), mark(".")] },
    }
    assert.deepStrictEqual(linesFromAwsOutput(output), [
      { at: 0, speaker: "spk_0", text: "One. Two." },
      { at: 4, speaker: "spk_0", text: "Three." },
    ])
  })

  void it("reads the speakers from speaker_labels in older outputs", () => {
    const output: AwsTranscriptOutput = {
      results: {
        items: [word("Yes", 1), word("No", 2)],
        speaker_labels: { segments: [{ items: [{ start_time: "1.00", speaker_label: "spk_1" }, { start_time: "2.00", speaker_label: "spk_0" }] }] },
      },
    }
    assert.deepStrictEqual(linesFromAwsOutput(output).map(({ speaker, text }) => [speaker, text]), [["spk_1", "Yes"], ["spk_0", "No"]])
  })
})

void describe("transcript speakers", () => {
  const lines = [
    { at: 0, speaker: "spk_0", text: "Hello." },
    { at: 3, speaker: "spk_0", text: "This is Giulia from support, how can I help?" },
    { at: 3725, speaker: "spk_1", text: "The printer jams." },
  ]

  void it("are hinted by a quote of their first line with something in it, in the order they first speak", () => {
    assert.deepStrictEqual(quotedSpeakers(lines), [
      { label: "spk_0", hint: "“This is Giulia from support, how can I help?”", suggestedName: null, name: null },
      { label: "spk_1", hint: "“The printer jams.”", suggestedName: null, name: null },
    ])
  })

  void it("go by their given name, else the suggested one, else their number in the transcript", () => {
    const speakers = [
      { label: "spk_0", hint: "", suggestedName: "Giulia", name: null },
      { label: "spk_1", hint: "", suggestedName: null, name: null },
    ]
    assert.strictEqual(transcriptText({ lines, speakers }), [
      "[00:00] Giulia: Hello.",
      "[00:03] Giulia: This is Giulia from support, how can I help?",
      "[1:02:05] Speaker 2: The printer jams.",
    ].join("\n"))
    assert.strictEqual(speakerName([{ ...speakers[0] as TranscriptSpeaker, name: "Giulia Rossi" }], "spk_0"), "Giulia Rossi")
  })
})

void describe("transcription job", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>

  const createTranscription = async(overrides: Partial<NewTranscriptionSchema> = {}) => {
    const { id } = await transcriptionsService.insert({
      organizationId: fixture.organizationId,
      uploaderId: fixture.member.id,
      source: TRANSCRIPTION_SOURCE.ASSISTANT_FILE,
      s3Key: `files/test/${Date.now()}-${Math.random()}`,
      mimeType: "audio/mpeg",
      provider: TRANSCRIPTION_PROVIDER.MOCK,
      durationSeconds: 50,
      ...overrides,
    })
    return id
  }

  /** A transcriber that behaves as the mock except where overridden. */
  const transcriberWith = (overrides: Partial<Transcriber>): Transcriber => ({ ...mockTranscriber, ...overrides })

  before(async() => {
    fixture = await createOrganizationFixture()
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("starts, then saves the lines once its provider is done, and meters the seconds", async() => {
    const id = await createTranscription()

    assert.deepStrictEqual(await runTranscription({ transcriptionId: id }, { last: false }), { checkAfterSeconds: mockTranscriber.pollSeconds })
    const started = await transcriptionsService.getOrFail(id)
    assert.strictEqual(started.status, TRANSCRIPTION_STATUS.PROCESSING)
    assert.strictEqual(started.providerJobId, `mock-${id}`)

    assert.strictEqual(await runTranscription({ transcriptionId: id }, { last: false }), null)
    const done = await transcriptionsService.getOrFail(id)
    assert.strictEqual(done.status, TRANSCRIPTION_STATUS.DONE)
    // one line every 20 s across 50 s, two speakers taking turns
    assert.deepStrictEqual(done.lines?.map(({ at, speaker }) => [at, speaker]), [[0, "spk_0"], [20, "spk_1"], [40, "spk_0"]])
    assert.ok(done.finishedTimestamp)

    // metering isn't awaited by the job
    await sleep(200)
    const usage = await drizzle.select().from(aiUsageTable)
      .where(and(eq(aiUsageTable.organizationId, fixture.organizationId), eq(aiUsageTable.operation, AI_USAGE_OPERATION.TRANSCRIPTION)))
    const [row, ...others] = usage
    assert.ok(row)
    assert.strictEqual(others.length, 0)
    assert.strictEqual(row.audioSeconds, 50)
    assert.strictEqual(row.userId, fixture.member.id)

    // a stray job for it does nothing more
    assert.strictEqual(await runTranscription({ transcriptionId: id }, { last: false }), null)
  })

  void it("checks again while its provider is still on it", async() => {
    const id = await createTranscription()
    const pending = transcriberWith({ check: async() => ({ state: "pending" }) })
    await runTranscription({ transcriptionId: id }, { last: false }, pending)

    assert.deepStrictEqual(await runTranscription({ transcriptionId: id }, { last: false }, pending), { checkAfterSeconds: mockTranscriber.pollSeconds })
    assert.strictEqual((await transcriptionsService.getOrFail(id)).status, TRANSCRIPTION_STATUS.PROCESSING)
  })

  void it("is given up on when its provider runs for too long", async() => {
    const id = await createTranscription({
      status: TRANSCRIPTION_STATUS.PROCESSING,
      providerJobId: "stuck",
      startedTimestamp: new Date(Date.now() - 7 * 60 * 60 * 1000),
    })
    await runTranscription({ transcriptionId: id }, { last: false }, transcriberWith({ check: async() => ({ state: "pending" }) }))

    const failed = await transcriptionsService.getOrFail(id)
    assert.strictEqual(failed.status, TRANSCRIPTION_STATUS.FAILED)
    assert.strictEqual(failed.failure, TRANSCRIPTION_FAILURE.FAILED)
  })

  void it("fails as unsupported for a recording it can't read, at once", async() => {
    const id = await createTranscription()
    await runTranscription({ transcriptionId: id }, { last: false }, transcriberWith({ start: async() => {
      throw new UnreadableMediaError("No audio")
    } }))

    const failed = await transcriptionsService.getOrFail(id)
    assert.strictEqual(failed.status, TRANSCRIPTION_STATUS.FAILED)
    assert.strictEqual(failed.failure, TRANSCRIPTION_FAILURE.UNSUPPORTED)
  })

  void it("fails as unsupported when its provider's job fails", async() => {
    const id = await createTranscription()
    const refusing = transcriberWith({ check: async() => ({ state: "failed", reason: "Unsupported media format" }) })
    await runTranscription({ transcriptionId: id }, { last: false }, refusing)
    await runTranscription({ transcriptionId: id }, { last: false }, refusing)

    assert.strictEqual((await transcriptionsService.getOrFail(id)).failure, TRANSCRIPTION_FAILURE.UNSUPPORTED)
  })

  void it("is retried while its provider doesn't answer, and fails as unavailable on the last attempt", async() => {
    const id = await createTranscription()
    const down = transcriberWith({ start: async() => {
      throw new Error("ThrottlingException")
    } })

    await assert.rejects(runTranscription({ transcriptionId: id }, { last: false }, down))
    assert.strictEqual((await transcriptionsService.getOrFail(id)).status, TRANSCRIPTION_STATUS.QUEUED)

    await runTranscription({ transcriptionId: id }, { last: true }, down)
    const failed = await transcriptionsService.getOrFail(id)
    assert.strictEqual(failed.status, TRANSCRIPTION_STATUS.FAILED)
    assert.strictEqual(failed.failure, TRANSCRIPTION_FAILURE.UNAVAILABLE)
  })

  void it("suggests the speakers once done (quotes for a mock transcript), for the uploader to name", async() => {
    const id = await createTranscription({ durationSeconds: 30 })
    assert.strictEqual((await nameTranscriptionSpeakers(id, [])).error?.status, 409)
    await runTranscription({ transcriptionId: id }, { last: false })
    await runTranscription({ transcriptionId: id }, { last: false })
    const { speakers } = await transcriptionsService.getOrFail(id)
    assert.deepStrictEqual(speakers?.map(({ label, name }) => [label, name]), [["spk_0", null], ["spk_1", null]])
    assert.strictEqual(speakers[0]?.hint, "“Transcription not available yet: example line 1”")

    const named = await nameTranscriptionSpeakers(id, [{ label: "spk_1", name: "  Marco Bianchi " }])
    assert.deepStrictEqual(named.data?.map(({ name }) => name), [null, "Marco Bianchi"])
    // null takes it back to the suggestion; a label it doesn't have is refused
    assert.deepStrictEqual((await nameTranscriptionSpeakers(id, [{ label: "spk_1", name: null }])).data?.map(({ name }) => name), [null, null])
    assert.strictEqual((await nameTranscriptionSpeakers(id, [{ label: "spk_7", name: "Nobody" }])).error?.status, 400)
    assert.strictEqual((await nameTranscriptionSpeakers(0, [])).error?.status, 404)
  })
})
