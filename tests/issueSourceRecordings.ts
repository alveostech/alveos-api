import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import client from "$sdk/client"
import env from "$env"
import { issueAttachmentTranscribed } from "$domains/issues/sourceRecordings"
import { deleteOrphanTranscriptions } from "$jobs/orphanTranscriptions"
import { ISSUE_SOURCE_STATUS } from "$types/issueSources"
import { TRANSCRIPTION_FAILURE, TRANSCRIPTION_PROVIDER, TRANSCRIPTION_SOURCE, TRANSCRIPTION_STATUS } from "$types/transcriptions"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

const MB = 1024 * 1024

// Recordings are transcribed by the API's job with the mock transcriber (TRANSCRIBER=mock, else these are skipped); a mock transcript
// gets a placeholder review, so the model isn't called.
void describe("issue sources from recordings", { skip: env.TRANSCRIBER !== "mock" && "the API must run with TRANSCRIBER=mock" }, () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let departmentHandler: { targetDepartmentId: number }
  let typeId: number

  const createIssue = async(title: string) => {
    const { status, data } = await client.issues.createIssue({ handler: departmentHandler, title, typeId, priority: "MEDIUM" })
    assert.strictEqual(status, 200)
    return data
  }

  /** A recording uploaded as an attachment of the issue (any bytes: the mock doesn't read them). */
  const uploadRecording = async(issueId: number, durationSeconds = 45) => {
    const handler = { targetIssueId: issueId }
    const body = Buffer.from("ID3 not really an mp3")
    const { data } = await client.issues.createIssueAttachment({ handler, issueId, fileName: "call.mp3", mimeType: "audio/mpeg", size: body.length, durationSeconds })
    await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": "audio/mpeg" }, body })
    assert.strictEqual((await client.issues.confirmIssueAttachmentUpload({ handler, attachmentId: data.attachment.id })).status, 200)
    return data.attachment
  }

  const sourceOf = async(issueId: number, sourceId: number) =>
    (await client.issues.listIssueSources({ handler: { targetIssueId: issueId }, issueId })).data.find(({ id }) => id === sourceId)

  /** Polls the source as the app does until it's no longer PROCESSING. */
  const processed = async(issueId: number, sourceId: number) => {
    for (let attempt = 0; attempt < 60; attempt++) {
      const source = await sourceOf(issueId, sourceId)
      if (source && source.status !== "PROCESSING") {
        return source
      }
      await sleep(500)
    }
    throw new Error(`Source ${sourceId} still processing`)
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Recordings desk",
      template: "SUPPORT",
    })
    departmentHandler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler: departmentHandler })).data.find(type => !type.hasRequester)?.id ?? 0
    await loginAs(fixture.member.email)
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("is an attachment with its duration, up to two hours, and the size of its kind", async() => {
    const issue = await createIssue("Call about the grinder")
    const handler = { targetIssueId: issue.id }
    const create = (size: number, durationSeconds?: number) =>
      client.issues.createIssueAttachment({ handler, issueId: issue.id, fileName: "call.mp4", mimeType: "video/mp4", size, durationSeconds })

    assert.strictEqual((await create(MB)).status, 400)
    assert.strictEqual((await create(MB, 2 * 60 * 60 + 1)).status, 400)
    assert.strictEqual((await create(2 * 1024 * MB + 1, 60)).status, 400)
    const ok = await create(2 * 1024 * MB, 60)
    assert.strictEqual(ok.status, 200)
    assert.strictEqual(ok.data.attachment.durationSeconds, 60)
    // other files keep their 25 MB
    assert.strictEqual((await client.issues.createIssueAttachment({ handler, issueId: issue.id, fileName: "a.pdf", mimeType: "application/pdf", size: 26 * MB })).status, 400)
  })

  void it("is transcribed, then reviewed from its transcript, its speakers to name", async() => {
    const issue = await createIssue("Customer called about the grinder")
    const attachment = await uploadRecording(issue.id)
    const handler = { targetIssueId: issue.id }
    const { data: created } = await client.issues.createIssueSource({ handler, issueId: issue.id, attachmentId: attachment.id })
    assert.strictEqual(created.status, "PROCESSING")
    assert.strictEqual(created.transcript, null)

    const source = await processed(issue.id, created.id)
    assert.strictEqual(source.status, "TO_REVIEW")
    // a mock transcript isn't sent to the model
    assert.deepStrictEqual(source.review?.changes, [])
    assert.ok(source.review.summary.includes("real transcription isn't available yet"))
    assert.strictEqual(source.transcript?.provider, "MOCK")
    assert.deepStrictEqual(source.transcript.lines.map(({ at, speakerName }) => [at, speakerName]), [[0, "Speaker 1"], [20, "Speaker 2"], [40, "Speaker 1"]])

    const named = await client.issues.nameIssueSourceSpeakers({ handler, issueId: issue.id, sourceId: source.id, speakers: [{ label: "spk_1", name: "Marco" }] })
    assert.strictEqual(named.status, 200)
    assert.strictEqual(named.data.transcript?.lines[1]?.speakerName, "Marco")
    assert.strictEqual((await client.issues.nameIssueSourceSpeakers({ handler, issueId: issue.id, sourceId: source.id, speakers: [{ label: "spk_5", name: "X" }] })).status, 400)
  })

  void it("fails as its transcription did, and is transcribed again when retried", async() => {
    const issue = await createIssue("Call that couldn't be heard")
    const attachment = await uploadRecording(issue.id)
    // as the job leaves a transcription that failed, before the source was reviewed
    const failed = await service("transcriptions").insert({
      organizationId: fixture.organizationId,
      uploaderId: fixture.member.id,
      source: TRANSCRIPTION_SOURCE.ISSUE_ATTACHMENT,
      s3Key: "unused",
      mimeType: "audio/mpeg",
      provider: TRANSCRIPTION_PROVIDER.MOCK,
      durationSeconds: 45,
      status: TRANSCRIPTION_STATUS.FAILED,
      failure: TRANSCRIPTION_FAILURE.UNSUPPORTED,
    })
    await service("issueAttachments").update(attachment.id, { transcriptionId: failed.id })
    const { id: sourceId } = await service("issueSources").insert({ issueId: issue.id, attachmentId: attachment.id, uploaderId: fixture.member.id })
    await issueAttachmentTranscribed(await service("transcriptions").getOrFail(failed.id))

    const source = await sourceOf(issue.id, sourceId)
    assert.strictEqual(source?.status, "FAILED")
    assert.strictEqual(source.failure, "UNSUPPORTED")

    const retried = await client.issues.retryIssueSource({ handler: { targetIssueId: issue.id }, issueId: issue.id, sourceId })
    assert.strictEqual(retried.status, 200)
    assert.strictEqual((await processed(issue.id, sourceId)).status, "TO_REVIEW")
    assert.notStrictEqual((await service("issueAttachments").getOrFail(attachment.id)).transcriptionId, failed.id)
  })

  void it("leaves no transcription behind once nothing points to it", async() => {
    const issue = await createIssue("Call kept")
    const attachment = await uploadRecording(issue.id)
    const { data: kept } = await client.issues.createIssueSource({ handler: { targetIssueId: issue.id }, issueId: issue.id, attachmentId: attachment.id })
    await processed(issue.id, kept.id)
    const { transcriptionId } = await service("issueAttachments").getOrFail(attachment.id)
    const orphan = await service("transcriptions").insert({
      organizationId: fixture.organizationId,
      uploaderId: null,
      source: TRANSCRIPTION_SOURCE.ISSUE_ATTACHMENT,
      s3Key: "gone",
      mimeType: "audio/mpeg",
      provider: TRANSCRIPTION_PROVIDER.MOCK,
      durationSeconds: 10,
      // unlinked for over an hour: an orphan (newer ones, e.g. of other tests running, are left alone)
      creationTimestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    })

    await deleteOrphanTranscriptions()
    assert.ok(!await service("transcriptions").get(orphan.id))
    assert.ok(await service("transcriptions").get(transcriptionId ?? 0))
    // what the source shows is still there
    assert.strictEqual((await sourceOf(issue.id, kept.id))?.status, ISSUE_SOURCE_STATUS.TO_REVIEW)
  })
})
