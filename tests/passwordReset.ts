import { after, beforeEach, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import service from "$utils/service"
import { postgresInstance } from "$utils/drizzle/instance"
import { PASSWORD, createAccount, loginAs, loginElsewhere, logout, meStatusWith, uniqueEmail } from "./_fixtures"
import { latestEmailTo, linkCode } from "./_mailhog"

// The SDK types `data` as the 200 body only: read a 404's `reason` past it
const reasonOf = (data: unknown) => (data as { reason?: string }).reason

/** The code in the latest reset email sent to `email`. */
const resetCode = async(email: string) => {
  const sent = await latestEmailTo(email)
  const code = sent && linkCode(sent.body, "/reset-password")
  assert.ok(code, `a reset link reached ${email}`)
  return code
}

void describe("password reset", () => {
  // the reset routes are for signed-out people
  beforeEach(() => {
    logout()
  })

  after(async() => {
    await postgresInstance.end()
  })

  void it("request: the same answer for any email, a link only for an existing account", async() => {
    const account = await createAccount("reset-request")
    const unknown = uniqueEmail("nobody")

    const forAccount = await client.auth.requestPasswordReset({ email: account.email.toUpperCase() })
    const forUnknown = await client.auth.requestPasswordReset({ email: unknown })
    assert.strictEqual(forAccount.status, 200)
    assert.deepStrictEqual(forUnknown.data, forAccount.data)

    assert.match((await latestEmailTo(account.email))?.subject ?? "", /Reset your Alveos password/)
    assert.strictEqual(await latestEmailTo(unknown), null)
  })

  void it("no link for a pending invite or a blocked account", async() => {
    const blocked = await createAccount("reset-blocked")
    await service("users").update(blocked.id, { blocked: true })
    const pending = await createAccount("reset-pending")
    await service("users").update(pending.id, { accountCompleted: false })

    await client.auth.requestPasswordReset({ email: blocked.email })
    await client.auth.requestPasswordReset({ email: pending.email })

    assert.strictEqual(await latestEmailTo(blocked.email), null)
    assert.strictEqual(await latestEmailTo(pending.email), null)
  })

  void it("confirm: new password, every session ended, signed in, notified; the link works once", async() => {
    const account = await createAccount("reset-confirm")
    const elsewhere = await loginElsewhere(account.email, PASSWORD)
    await client.auth.requestPasswordReset({ email: account.email })
    const code = await resetCode(account.email)

    logout()
    const tooShort = await client.auth.resetPassword({ code, password: "short" })
    assert.strictEqual(tooShort.status, 400)

    const reset = await client.auth.resetPassword({ code, password: "brand-new-pass" })
    assert.strictEqual(reset.status, 200)

    // signed in by the reset; the session opened before it is gone
    assert.strictEqual((await client.auth.me({})).data.email, account.email)
    assert.strictEqual(await meStatusWith(elsewhere), 401)
    assert.match((await latestEmailTo(account.email))?.subject ?? "", /password was changed/)

    logout()
    const reused = await client.auth.resetPassword({ code, password: "another-pass" })
    assert.strictEqual(reused.status, 404)
    assert.strictEqual(reasonOf(reused.data), "ALREADY_USED")

    assert.strictEqual((await client.auth.login({ email: account.email, password: PASSWORD })).status, 401)
    assert.strictEqual((await client.auth.login({ email: account.email, password: "brand-new-pass" })).status, 200)
  })

  void it("a new request makes the previous link stop working", async() => {
    const account = await createAccount("reset-twice")
    await client.auth.requestPasswordReset({ email: account.email })
    const firstCode = await resetCode(account.email)
    await client.auth.requestPasswordReset({ email: account.email })
    // the second email takes a moment: wait until it's the latest one
    let secondCode = firstCode
    for (let attempt = 0; attempt < 10 && secondCode === firstCode; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 200))
      secondCode = await resetCode(account.email)
    }
    assert.notStrictEqual(secondCode, firstCode)

    const old = await client.auth.resetPassword({ code: firstCode, password: "brand-new-pass" })
    assert.strictEqual(old.status, 404)
    assert.strictEqual((await client.auth.resetPassword({ code: secondCode, password: "brand-new-pass" })).status, 200)
  })

  void it("resetPassword:404 NOT_FOUND for a made-up code", async() => {
    const { status, data } = await client.auth.resetPassword({ code: "0".repeat(64), password: "brand-new-pass" })
    assert.strictEqual(status, 404)
    assert.strictEqual(reasonOf(data), "NOT_FOUND")
  })

  void it("changing the password from the profile sends the notice too", async() => {
    const account = await createAccount("profile-change")
    await loginAs(account.email)
    const changed = await client.users.changeMyPassword({ currentPassword: PASSWORD, newPassword: "brand-new-pass" })
    assert.strictEqual(changed.status, 200)
    assert.match((await latestEmailTo(account.email))?.subject ?? "", /password was changed/)
  })
})
