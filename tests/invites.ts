import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import service from "$utils/service"
import { postgresInstance } from "$utils/drizzle/instance"
import { PASSWORD, createAccount, createOrganizationFixture, loginAs, logout, uniqueEmail } from "./_fixtures"
import { latestEmailTo, linkCode } from "./_mailhog"

// The SDK types `data` as the 200 body only: read a 404's `reason` past it
const reasonOf = (data: unknown) => (data as { reason?: string }).reason

void describe("invites", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }

  /** Invites `email` as a member, as the fixture's admin; returns the response. */
  const invite = async(email: string, departments: { departmentId: number, role: "ADMIN" | "MEMBER" }[] = []) => {
    await loginAs(fixture.admin.email)
    return client.organizations.inviteOrganizationUser({ handler, name: "Invited Person", email, role: "MEMBER", departments })
  }

  /** The code in the latest invite email sent to `email`. */
  const inviteCode = async(email: string) => {
    const sent = await latestEmailTo(email)
    const code = sent && linkCode(sent.body, "/complete-account")
    assert.ok(code, `an invite link reached ${email}`)
    return code
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("a new email: pending account, invite email, then completed from the link and signed in", async() => {
    const email = uniqueEmail("NEW")
    const invited = await invite(email)
    assert.strictEqual(invited.status, 200)
    assert.strictEqual(invited.data.status, "INVITED")

    const lowercase = email.toLowerCase()
    const sent = await latestEmailTo(lowercase)
    assert.match(sent?.subject ?? "", /invited you to join/)
    const code = await inviteCode(lowercase)

    // pending: listed as such, and no way to log in yet
    const { data: members } = await client.organizations.listOrganizationUsers({ handler, nItems: 100 })
    assert.strictEqual(members.items.find(({ id }) => id === invited.data.userId)?.accountCompleted, false)
    logout()
    assert.strictEqual((await client.auth.login({ email: lowercase, password: PASSWORD })).status, 401)

    const details = await client.auth.getInvite({ code })
    assert.strictEqual(details.status, 200)
    assert.strictEqual(details.data.email, lowercase)
    assert.strictEqual(details.data.name, "Invited Person")
    assert.deepStrictEqual(details.data.organizations.map(({ id }) => id), [fixture.organizationId])

    const tooShort = await client.auth.completeAccount({ code, name: "Ada", password: "short" })
    assert.strictEqual(tooShort.status, 400)

    const completed = await client.auth.completeAccount({ code, name: "  Ada Lovelace ", password: "brand-new-pass" })
    assert.strictEqual(completed.status, 200)
    assert.strictEqual(completed.data.name, "Ada Lovelace")
    assert.strictEqual(completed.data.accountCompleted, true)

    // signed in by completing, and the link is spent
    const me = await client.auth.me({})
    assert.strictEqual(me.data.email, lowercase)
    assert.strictEqual(me.data.organizationUsers[0]?.organizationId, fixture.organizationId)
    // links are for signed-out people: sign out before trying it again
    logout()
    const reused = await client.auth.completeAccount({ code, name: "Ada", password: "another-pass" })
    assert.strictEqual(reused.status, 404)
    assert.strictEqual(reasonOf(reused.data), "ALREADY_USED")

    assert.strictEqual((await client.auth.login({ email: lowercase, password: "brand-new-pass" })).status, 200)
  })

  void it("an existing account: added right away and notified, no code", async() => {
    const existing = await createAccount("existing")
    const invited = await invite(existing.email)
    assert.strictEqual(invited.status, 200)
    assert.strictEqual(invited.data.status, "ADDED")
    assert.match((await latestEmailTo(existing.email))?.subject ?? "", /You’re now in/)

    const { data: members } = await client.organizations.listOrganizationUsers({ handler, nItems: 100 })
    assert.strictEqual(members.items.find(({ id }) => id === existing.id)?.accountCompleted, true)
  })

  void it("409 for a member, 404 for another organization's department, 403 for a non-admin", async() => {
    const member = await invite(fixture.member.email)
    assert.strictEqual(member.status, 409)

    const missingDepartment = await invite(uniqueEmail("dept"), [{ departmentId: -1, role: "MEMBER" }])
    assert.strictEqual(missingDepartment.status, 404)

    await loginAs(fixture.member.email)
    const notAdmin = await client.organizations.inviteOrganizationUser({ handler, name: "X", email: uniqueEmail("x"), role: "MEMBER", departments: [] })
    assert.strictEqual(notAdmin.status, 403)
  })

  void it("resend: a new link works, the previous one doesn't", async() => {
    const email = uniqueEmail("resend")
    const invited = await invite(email)
    const firstCode = await inviteCode(email)

    const resent = await client.organizations.resendOrganizationInvite({ handler, userId: invited.data.userId })
    assert.strictEqual(resent.status, 200)
    const secondCode = await inviteCode(email)
    assert.notStrictEqual(secondCode, firstCode)

    // as the invited person (signed out) would open them
    logout()
    assert.strictEqual((await client.auth.getInvite({ code: firstCode })).status, 404)
    assert.strictEqual((await client.auth.getInvite({ code: secondCode })).status, 200)

    // nothing to resend once the account is complete
    await loginAs(fixture.admin.email)
    const completedMember = await client.organizations.resendOrganizationInvite({ handler, userId: fixture.member.id })
    assert.strictEqual(completedMember.status, 404)
  })

  void it("revoking a pending invite deletes the account and kills the link", async() => {
    const email = uniqueEmail("revoke")
    const invited = await invite(email)
    const code = await inviteCode(email)

    const removed = await client.organizations.removeOrganizationUser({ handler, userId: invited.data.userId })
    assert.strictEqual(removed.status, 200)
    assert.strictEqual(await service("users").get(invited.data.userId), null)

    logout()
    const details = await client.auth.getInvite({ code })
    assert.strictEqual(details.status, 404)
    assert.strictEqual(reasonOf(details.data), "NOT_FOUND")
  })

  void it("getInvite:404 NOT_FOUND for a made-up code", async() => {
    logout()
    const { status, data } = await client.auth.getInvite({ code: "0".repeat(64) })
    assert.strictEqual(status, 404)
    assert.strictEqual(reasonOf(data), "NOT_FOUND")
  })
})
