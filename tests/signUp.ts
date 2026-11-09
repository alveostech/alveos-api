import { after, beforeEach, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import service from "$utils/service"
import { postgresInstance } from "$utils/drizzle/instance"
import { createAccount, logout, uniqueEmail } from "./_fixtures"
import { latestEmailTo, linkCode } from "./_mailhog"

/** The code in the latest sign-up email sent to `email`. */
const signUpCode = async(email: string) => {
  const sent = await latestEmailTo(email)
  assert.match(sent?.subject ?? "", /Finish creating your Alveos account/)
  const code = sent && linkCode(sent.body, "/complete-account")
  assert.ok(code, `a sign-up link reached ${email}`)
  return code
}

void describe("sign-up", () => {
  // signing up is for signed-out people
  beforeEach(() => {
    logout()
  })

  after(async() => {
    await postgresInstance.end()
  })

  void it("a new email: a link to finish the account, which signs in with no organization", async() => {
    const email = uniqueEmail("sign-up-new")
    const signedUp = await client.auth.signUp({ name: "Ada", email })
    assert.strictEqual(signedUp.status, 200)
    const code = await signUpCode(email)

    // not usable before the link: no password yet
    assert.strictEqual((await client.auth.login({ email, password: "a-good-password" })).status, 401)

    const invite = await client.auth.getInvite({ code })
    assert.deepStrictEqual(invite.data, { email, name: "Ada", organizations: [], staff: false })

    const completed = await client.auth.completeAccount({ code, name: "Ada Lovelace", password: "a-good-password" })
    assert.strictEqual(completed.status, 200)
    const me = await client.auth.me({})
    assert.strictEqual(me.data.name, "Ada Lovelace")
    assert.deepStrictEqual(me.data.organizationUsers, [])

    logout()
    assert.strictEqual((await client.auth.login({ email, password: "a-good-password" })).status, 200)
  })

  void it("an existing account: the same answer, told it has an account, nothing changes", async() => {
    const account = await createAccount("sign-up-existing")
    const unknown = uniqueEmail("sign-up-unknown")

    const forAccount = await client.auth.signUp({ name: "Someone", email: account.email.toUpperCase() })
    const forUnknown = await client.auth.signUp({ name: "Someone", email: unknown })
    assert.deepStrictEqual(forAccount.data, forUnknown.data)

    assert.match((await latestEmailTo(account.email))?.subject ?? "", /already have an Alveos account/)
    assert.strictEqual((await service("users").getOrFail(account.id)).name, "sign-up-existing")
  })

  void it("signing up again: only the latest link works", async() => {
    const email = uniqueEmail("sign-up-twice")
    await client.auth.signUp({ name: "First", email })
    const first = await signUpCode(email)
    await client.auth.signUp({ name: "Second", email })
    // the second email arrives after the first one: wait for its code to differ
    let second = first
    for (let attempt = 0; attempt < 10 && second === first; attempt++) {
      second = await signUpCode(email)
    }
    assert.notStrictEqual(second, first)

    assert.strictEqual((await client.auth.getInvite({ code: first })).status, 404)
    assert.strictEqual((await client.auth.getInvite({ code: second })).status, 200)
  })

  void it("a blocked account gets nothing", async() => {
    const blocked = await createAccount("sign-up-blocked")
    await service("users").update(blocked.id, { blocked: true })

    await client.auth.signUp({ name: "Blocked", email: blocked.email })
    assert.strictEqual(await latestEmailTo(blocked.email), null)
  })
})
