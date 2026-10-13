import { describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { latestEmailTo } from "./_mailhog"

void describe("emails", () => {
  void it("internalSendSampleEmail: delivered to MailHog, in the request's Accept-Language", async() => {
    const to = `sample-${Date.now()}@example.com`

    const { status } = await client.internal.internalSendSampleEmail({ to }, { headers: { "Accept-Language": "it-IT,it;q=0.9" } })
    assert.strictEqual(status, 200)

    const email = await latestEmailTo(to)
    assert.ok(email, "the email reached MailHog")
    assert.strictEqual(email.subject, "Verifica delle email di Alveos")
  })

  void it("internalSendSampleEmail: falls back to English for an unsupported language", async() => {
    const to = `sample-fallback-${Date.now()}@example.com`

    await client.internal.internalSendSampleEmail({ to }, { headers: { "Accept-Language": "fr-FR" } })

    const email = await latestEmailTo(to)
    assert.strictEqual(email?.subject, "Alveos email check")
  })
})
