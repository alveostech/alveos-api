import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { ACCOUNT_ROLE } from "$types/users"
import { PASSWORD, createAccount, createOrganizationFixture, loginAs, loginElsewhere, logout, meStatusWith, uniqueEmail } from "./_fixtures"
import { latestEmailTo, linkCode } from "./_mailhog"

// The SDK types `data` as the 200 body only: read a 404's `reason` past it
const reasonOf = (data: unknown) => (data as { reason?: string }).reason

/** A completed account made staff directly, as `staff:grant` does. */
const createStaff = async(label: string) => {
  const account = await createAccount(label)
  await service("users").update(account.id, { role: ACCOUNT_ROLE.STAFF })
  return account
}

/** The code in the latest invite email sent to `email`. */
const inviteCode = async(email: string) => {
  const sent = await latestEmailTo(email)
  const code = sent && linkCode(sent.body, "/complete-account")
  assert.ok(code, `an invite link reached ${email}`)
  return code
}

/** The latest audit entries about `userId`, newest first. */
const auditAbout = async(userId: number) => {
  const { data } = await client.staff.listStaffAuditLog({
    filters: [{ field: "targetUser", operator: "IS_ANY_OF", values: [String(userId)] }],
  })
  return data.items
}

void describe("staff", () => {
  let staff: Awaited<ReturnType<typeof createStaff>>
  let customer: Awaited<ReturnType<typeof createAccount>>

  before(async() => {
    staff = await createStaff("staff")
    customer = await createAccount("customer")
  })

  after(async() => {
    await postgresInstance.end()
  })

  void it("401 without a session, 403 for a customer account", async() => {
    logout()
    assert.strictEqual((await client.staff.listStaff({})).status, 401)
    assert.strictEqual((await client.staff.inviteStaff({ name: "Nobody", email: uniqueEmail("nobody") })).status, 401)

    await loginAs(customer.email)
    assert.strictEqual((await client.staff.listStaff({})).status, 403)
    assert.strictEqual((await client.staff.inviteStaff({ name: "Nobody", email: uniqueEmail("nobody") })).status, 403)
    assert.strictEqual((await client.staff.revokeStaff({ userId: staff.id })).status, 403)
    assert.strictEqual((await client.staff.listStaffAuditLog({})).status, 403)
  })

  void it("a new email: pending staff, invite email, completed from the link; audited", async() => {
    await loginAs(staff.email)
    const email = uniqueEmail("new-staff")
    const invited = await client.staff.inviteStaff({ name: "New Staff", email })
    assert.strictEqual(invited.status, 200)
    assert.strictEqual(invited.data.status, "INVITED")

    const sent = await latestEmailTo(email)
    assert.match(sent?.subject ?? "", /Alveos staff/)
    const code = await inviteCode(email)

    // pending: listed as such
    const listed = await client.staff.listStaff({ filters: [{ field: "email", operator: "CONTAINS", values: [email] }] })
    assert.strictEqual(listed.data.items[0]?.accountCompleted, false)

    logout()
    const details = await client.auth.getInvite({ code })
    assert.strictEqual(details.status, 200)
    assert.strictEqual(details.data.staff, true)
    assert.deepStrictEqual(details.data.organizations, [])

    const completed = await client.auth.completeAccount({ code, name: "New Staff", password: PASSWORD })
    assert.strictEqual(completed.status, 200)
    const me = await client.auth.me({})
    assert.strictEqual(me.data.role, "STAFF")

    await loginAs(staff.email)
    const [entry] = await auditAbout(invited.data.userId)
    assert.strictEqual(entry?.action, "STAFF_INVITED")
    assert.strictEqual(entry.actor?.id, staff.id)
    assert.deepStrictEqual(entry.details, { email, existingAccount: false })
  })

  void it("an existing account: staff right away and notified; 409 once already staff", async() => {
    const account = await createAccount("existing")
    await loginAs(staff.email)

    const added = await client.staff.inviteStaff({ name: "Ignored", email: account.email })
    assert.strictEqual(added.status, 200)
    assert.strictEqual(added.data.status, "ADDED")
    assert.strictEqual((await service("users").getOrFail(account.id)).role, ACCOUNT_ROLE.STAFF)
    assert.match((await latestEmailTo(account.email))?.subject ?? "", /now on the Alveos staff/)

    assert.strictEqual((await client.staff.inviteStaff({ name: "Again", email: account.email })).status, 409)
  })

  void it("a blocked account can't be invited", async() => {
    const blocked = await createAccount("blocked")
    await service("users").update(blocked.id, { blocked: true })
    await loginAs(staff.email)
    assert.strictEqual((await client.staff.inviteStaff({ name: "Blocked", email: blocked.email })).status, 409)
  })

  void it("resend: a new link replaces the old one; 404 without a pending staff invite", async() => {
    await loginAs(staff.email)
    const email = uniqueEmail("resend-staff")
    const invited = await client.staff.inviteStaff({ name: "Resend", email })
    const oldCode = await inviteCode(email)

    const resent = await client.staff.resendStaffInvite({ userId: invited.data.userId })
    assert.strictEqual(resent.status, 200)
    const newCode = await inviteCode(email)
    assert.notStrictEqual(newCode, oldCode)

    logout()
    const old = await client.auth.getInvite({ code: oldCode })
    assert.strictEqual(old.status, 404)
    assert.ok(reasonOf(old.data))

    await loginAs(staff.email)
    assert.strictEqual((await client.staff.resendStaffInvite({ userId: staff.id })).status, 404)
    assert.strictEqual((await client.staff.resendStaffInvite({ userId: customer.id })).status, 404)
  })

  void it("revoke: never yourself; 404 for a customer", async() => {
    await loginAs(staff.email)
    assert.strictEqual((await client.staff.revokeStaff({ userId: staff.id })).status, 400)
    assert.strictEqual((await client.staff.revokeStaff({ userId: customer.id })).status, 404)
  })

  void it("revoke a pending invite: the account goes, the audit log keeps the email", async() => {
    await loginAs(staff.email)
    const email = uniqueEmail("withdrawn")
    const invited = await client.staff.inviteStaff({ name: "Withdrawn", email })

    const revoked = await client.staff.revokeStaff({ userId: invited.data.userId })
    assert.strictEqual(revoked.status, 200)
    assert.strictEqual(await service("users").get(invited.data.userId), null)

    const { data } = await client.staff.listStaffAuditLog({ filters: [{ field: "action", operator: "IS_ANY_OF", values: ["STAFF_REVOKED"] }] })
    const entry = data.items.find(item => (item.details as { email?: string }).email === email)
    assert.ok(entry, "the revocation is logged")
    assert.strictEqual(entry.targetUser, null)
    assert.deepStrictEqual(entry.details, { email, pendingInvite: true })
  })

  void it("revoke a pending invite of someone in an organization: kept, as a customer", async() => {
    const fixture = await createOrganizationFixture()
    try {
      const email = uniqueEmail("org-pending")
      await loginAs(fixture.admin.email)
      const invitedToOrganization = await client.organizations.inviteOrganizationUser({
        handler: { targetOrganizationId: fixture.organizationId },
        name: "Org Pending",
        email,
        role: "MEMBER",
        departments: [],
      })
      const userId = invitedToOrganization.data.userId

      await loginAs(staff.email)
      assert.strictEqual((await client.staff.inviteStaff({ name: "Org Pending", email })).data.status, "INVITED")
      assert.strictEqual((await client.staff.revokeStaff({ userId })).status, 200)

      const user = await service("users").getOrFail(userId)
      assert.strictEqual(user.role, ACCOUNT_ROLE.CUSTOMER)
    } finally {
      await fixture.cleanup()
    }
  })

  void it("revoke a completed staff member: back to customer, signed out everywhere", async() => {
    const other = await createStaff("other-staff")
    const otherSession = await loginElsewhere(other.email, PASSWORD)

    await loginAs(staff.email)
    assert.strictEqual((await client.staff.revokeStaff({ userId: other.id })).status, 200)
    assert.strictEqual((await service("users").getOrFail(other.id)).role, ACCOUNT_ROLE.CUSTOMER)
    assert.strictEqual(await meStatusWith(otherSession), 401)

    const [entry] = await auditAbout(other.id)
    assert.strictEqual(entry?.action, "STAFF_REVOKED")
    assert.deepStrictEqual(entry.details, { email: other.email, pendingInvite: false })
  })

  void it("listStaff: only staff, filtered and sorted; 400 on a filter that doesn't fit", async() => {
    await loginAs(staff.email)
    const { status, data } = await client.staff.listStaff({ nItems: 100, sorter: "-creationTimestamp" })
    assert.strictEqual(status, 200)
    assert.ok(data.items.some(({ id }) => id === staff.id))
    assert.ok(!data.items.some(({ id }) => id === customer.id))

    const filtered = await client.staff.listStaff({ filters: [{ field: "email", operator: "CONTAINS", values: [staff.email] }] })
    assert.deepStrictEqual(filtered.data.items.map(({ id }) => id), [staff.id])

    const wrong = await client.staff.listStaff({ filters: [{ field: "email", operator: "IS_ANY_OF", values: ["1"] }] })
    assert.strictEqual(wrong.status, 400)
  })
})
