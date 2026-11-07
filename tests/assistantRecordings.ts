import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import client from "$sdk/client"
import env from "$env"
import { proposeAction } from "$domains/assistant/actions"
import { finishExchange, startExchange } from "$domains/assistant/conversations"
import { conversationFiles, readConversationFile } from "$domains/assistant/files"
import { ASSISTANT_ACTION_TYPE } from "$types/assistant"
import { TRANSCRIPTION_PROVIDER } from "$types/transcriptions"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

const MB = 1024 * 1024

// Recordings are transcribed by the API's job with the mock transcriber (TRANSCRIBER=mock, else these are skipped): a few seconds,
// placeholder lines every 20 s from two speakers. The model isn't called.
void describe("assistant recordings", { skip: env.TRANSCRIBER !== "mock" && "the API must run with TRANSCRIBER=mock" }, () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }
  let departmentId: number
  let typeId: number

  const member = () => ({ userId: fixture.member.id, organizationId: fixture.organizationId })

  /** A recording uploaded by the member (any bytes: the mock doesn't read them), its upload confirmed. */
  const uploadRecording = async(fileName = "call.mp3", durationSeconds = 45) => {
    await loginAs(fixture.member.email)
    const body = Buffer.from("ID3 not really an mp3")
    const { data } = await client.assistant.createAssistantFile({ handler, fileName, mimeType: "audio/mpeg", size: body.length, durationSeconds })
    await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": "audio/mpeg" }, body })
    const confirmed = await client.assistant.confirmAssistantFileUpload({ handler, fileId: data.file.id })
    assert.strictEqual(confirmed.status, 200)
    return confirmed.data
  }

  /** Polls the file as the app does until its transcription is over. */
  const transcribed = async(fileId: number) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      const { data: [detail] } = await client.assistant.getAssistantFiles({ handler, fileIds: [fileId] })
      if (detail && detail.file.status !== "TRANSCRIBING") {
        return detail
      }
      await sleep(500)
    }
    throw new Error(`File ${fileId} still transcribing`)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({ handler, name: "Calls desk", template: "SUPPORT" })
    departmentId = department.id
    await client.organizations.setOrganizationUserDepartments({ handler, userId: fixture.member.id, departments: [{ departmentId, role: "MEMBER" }] })
    const { data: types } = await client.issueTypes.listIssueTypes({ handler: { targetDepartmentId: departmentId } })
    typeId = types.find(type => !type.hasRequester && !type.archived && type.fields.every(field => !field.required))?.id ?? 0
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("needs its duration, up to two hours, and fits the size of its kind", async() => {
    await loginAs(fixture.member.email)
    type MimeType = Parameters<typeof client.assistant.createAssistantFile>[0]["mimeType"]
    const create = (mimeType: MimeType, size: number, durationSeconds?: number) =>
      client.assistant.createAssistantFile({ handler, fileName: "call", mimeType, size, durationSeconds })

    assert.strictEqual((await create("audio/mpeg", MB)).status, 400)
    assert.strictEqual((await create("audio/mpeg", MB, 2 * 60 * 60 + 1)).status, 400)
    assert.strictEqual((await create("audio/mpeg", 301 * MB, 60)).status, 400)
    assert.strictEqual((await create("audio/wav", 300 * MB, 60)).status, 200)
    // 2 GB is past an integer column: the size is a bigint
    const video = await create("video/quicktime", 2 * 1024 * MB, 7200)
    assert.strictEqual(video.status, 200)
    assert.strictEqual(video.data.file.size, 2 * 1024 * MB)
    assert.strictEqual(video.data.file.durationSeconds, 7200)
    // documents keep their 25 MB
    assert.strictEqual((await create("application/pdf", 26 * MB)).status, 400)
  })

  void it("is transcribed after its upload, Alvy knowing meanwhile that its content isn't known yet, then has speakers to name", async() => {
    const file = await uploadRecording()
    assert.strictEqual(file.status, "TRANSCRIBING")
    // it can go with a question right away
    const early = (await conversationFiles({ ...member(), fileIds: [file.id] })).data?.section ?? ""
    assert.ok(early.includes("it's still being transcribed"))

    const ready = await transcribed(file.id)
    assert.strictEqual(ready.file.status, "READY")
    assert.strictEqual(ready.failure, null)
    assert.deepStrictEqual(ready.speakers?.map(({ label, name }) => [label, name]), [["spk_0", null], ["spk_1", null]])

    const named = await client.assistant.nameAssistantFileSpeakers({ handler, fileId: file.id, speakers: [{ label: "spk_0", name: "Giulia" }] })
    assert.strictEqual(named.status, 200)
    assert.deepStrictEqual(named.data.speakers?.map(({ name }) => name), ["Giulia", null])
    assert.strictEqual((await client.assistant.nameAssistantFileSpeakers({ handler, fileId: file.id, speakers: [{ label: "spk_9", name: "X" }] })).status, 400)

    // only its uploader sees it or names its speakers
    await loginAs(fixture.admin.email)
    assert.deepStrictEqual((await client.assistant.getAssistantFiles({ handler, fileIds: [file.id] })).data, [])
    assert.strictEqual((await client.assistant.nameAssistantFileSpeakers({ handler, fileId: file.id, speakers: [{ label: "spk_0", name: "X" }] })).status, 404)
  })

  void it("is listed to Alvy, which reads its transcript with the speakers' names when needed, never placeholder lines", async() => {
    const file = await uploadRecording("meeting.mp3", 30)
    await transcribed(file.id)
    const read = (fileIds = [file.id]) => readConversationFile({ ...member(), fileIds, fileId: file.id })

    const mock = (await conversationFiles({ ...member(), fileIds: [file.id] })).data?.section ?? ""
    assert.ok(mock.includes("its transcription isn't available yet"))
    assert.ok(!mock.includes("example line"))
    assert.strictEqual((await read()).error?.status, 409)
    // only the conversation's own files
    assert.strictEqual((await read([])).error?.status, 404)

    // as a real transcription would have it
    const { transcriptionId } = await service("assistantFiles").getOrFail(file.id)
    await service("transcriptions").update(transcriptionId ?? 0, {
      provider: TRANSCRIPTION_PROVIDER.AWS_TRANSCRIBE,
      lines: [{ at: 0, speaker: "spk_0", text: "Good morning." }, { at: 75, speaker: "spk_1", text: "The grinder is noisy." }],
      speakers: [{ label: "spk_0", hint: "", suggestedName: null, name: "Giulia" }, { label: "spk_1", hint: "", suggestedName: "Marco", name: null }],
    })
    // the prompt only lists it; its text comes from read_shared_file
    const listed = (await conversationFiles({ ...member(), fileIds: [file.id] })).data?.section ?? ""
    assert.ok(listed.includes(`- file ${file.id} "meeting.mp3": recording, 00:30, transcribed`))
    assert.ok(!listed.includes("Good morning"))
    const { data } = await read()
    assert.strictEqual(data?.text, "[00:00] Giulia: Good morning.\n[01:15] Marco: The grinder is noisy.")
    assert.strictEqual(data.nextOffset, null)
  })

  void it("shows in its conversation as a transcript to play, its lines linking the tickets that quote them", async() => {
    const file = await uploadRecording("bar-centrale.mp3", 60)
    // asked while it's still transcribed: it shows as processing, playable, with no lines yet
    const started = await startExchange(member(), { conversationId: null, question: "Open the tickets from the call", fileIds: [file.id] })
    assert.ok(started.data, started.error?.message)
    await finishExchange(started.data.exchange.id, { answer: "Done", links: [], sources: [] })
    const { data: processing } = await client.assistant.getAssistantConversation({ handler, conversationId: started.data.conversation.id })
    assert.strictEqual(processing.transcripts[0]?.status, "processing")
    assert.deepStrictEqual(processing.transcripts[0].lines, [])
    assert.ok(processing.transcripts[0].url)
    await transcribed(file.id)
    const ctx = { user: await service("users").getOrFail(fixture.member.id), organizationId: fixture.organizationId, exchangeId: started.data.exchange.id }
    const proposed = await proposeAction(ctx, ASSISTANT_ACTION_TYPE.CREATE_ISSUE, { departmentId, typeId, title: "Grinder noise", description: "", priority: "HIGH" }, {
      fileId: file.id,
      // in the line from 00:20, quoting it
      at: 25,
      quote: "example line 2",
    })
    assert.ok(proposed.data, proposed.error?.message)

    await loginAs(fixture.member.email)
    const { data } = await client.assistant.getAssistantConversation({ handler, conversationId: started.data.conversation.id })
    const [transcript] = data.transcripts
    assert.ok(transcript)
    assert.strictEqual(transcript.fileId, file.id)
    assert.strictEqual(transcript.status, "ready")
    assert.strictEqual(transcript.provider, "MOCK")
    assert.ok(transcript.url.includes("X-Amz-Signature"), "a presigned URL")
    assert.deepStrictEqual(transcript.lines.map(({ at, speakerName }) => [at, speakerName]), [[0, "Speaker 1"], [20, "Speaker 2"], [40, "Speaker 1"]])
    const quoted = transcript.lines[1]
    assert.strictEqual(quoted?.actionId, proposed.data.id)
    assert.strictEqual(quoted.highlight, "example line 2")
    assert.strictEqual(transcript.lines[0]?.actionId, null)
    // the file itself, as with every other file
    assert.strictEqual(data.exchanges[0]?.files[0]?.durationSeconds, 60)

    // deleting the conversation takes the transcription with it
    const { transcriptionId } = await service("assistantFiles").getOrFail(file.id)
    assert.strictEqual((await client.assistant.deleteAssistantConversation({ handler, conversationId: started.data.conversation.id })).status, 200)
    assert.ok(!await service("transcriptions").get(transcriptionId ?? 0))
  })
})
