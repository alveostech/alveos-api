import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { createOrganizationFixture, loginAs } from "./_fixtures"

void describe("assistant files", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }

  const createFile = async(content: string) => {
    const created = await client.assistant.createAssistantFile({
      handler,
      fileName: "call-notes.txt",
      mimeType: "text/plain",
      size: Buffer.byteLength(content),
    })
    assert.strictEqual(created.status, 200)
    return created.data
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("is ready only once its file is uploaded", async() => {
    await loginAs(fixture.member.email)
    const content = "Customer asked for a refund on order 1234"
    const { file, uploadUrl } = await createFile(content)
    assert.strictEqual(file.status, "PENDING")

    const early = await client.assistant.confirmAssistantFileUpload({ handler, fileId: file.id })
    assert.strictEqual(early.status, 409)

    const put = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
    assert.ok(put.ok, "upload to the presigned URL")
    const confirmed = await client.assistant.confirmAssistantFileUpload({ handler, fileId: file.id })
    assert.strictEqual(confirmed.status, 200)
    assert.strictEqual(confirmed.data.status, "READY")
  })

  void it("refuses images too large for the model", async() => {
    await loginAs(fixture.member.email)
    const { status } = await client.assistant.createAssistantFile({ handler, fileName: "screen.png", mimeType: "image/png", size: 6 * 1024 * 1024 })
    assert.strictEqual(status, 400)
  })

  void it("can't be read or sent by anyone but its uploader", async() => {
    await loginAs(fixture.member.email)
    const content = "Private notes"
    const { file, uploadUrl } = await createFile(content)
    await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
    assert.strictEqual((await client.assistant.confirmAssistantFileUpload({ handler, fileId: file.id })).status, 200)

    await loginAs(fixture.admin.email)
    const confirm = await client.assistant.confirmAssistantFileUpload({ handler, fileId: file.id })
    assert.strictEqual(confirm.status, 404)
    // refused before the model is asked
    const ask = await client.assistant.askAssistant({ handler, question: "What's in the file?", fileIds: [file.id] })
    assert.strictEqual(ask.status, 404)
  })
})
