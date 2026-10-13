import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { ACCOUNT_ROLE } from "$types/users"
import { PASSWORD, createAccount, createOrganizationFixture, loginAs, logout } from "./_fixtures"

const baseUrl = client.instance.defaults.baseURL ?? ""

/** Logs in outside the SDK, as another browser would: returns that session's cookie. */
const loginElsewhere = async(email: string, password: string) => {
  const res = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  const session = res.headers.getSetCookie().find(cookie => cookie.startsWith("sessionId="))
  if (res.status !== 200 || !session) {
    throw new Error(`Login elsewhere as ${email} failed with status ${res.status}`)
  }
  // "sessionId=…; Path=/; HttpOnly…" → "sessionId=…"
  return session.split(";")[0] ?? session
}

/** The status of `me` called with another browser's session cookie. */
const meStatusWith = async(cookie: string) => {
  const res = await fetch(`${baseUrl}/auth/me`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: "{}",
  })
  return res.status
}

void describe("users", () => {
  after(async() => {
    await postgresInstance.end()
  })

  void describe("getUser and listUsers", () => {
    let staff: Awaited<ReturnType<typeof createAccount>>
    let customer: Awaited<ReturnType<typeof createAccount>>

    before(async() => {
      staff = await createAccount("staff")
      await service("users").update(staff.id, { role: ACCOUNT_ROLE.STAFF })
      customer = await createAccount("customer")
    })

    void it("401 without a session", async() => {
      logout()
      assert.strictEqual((await client.users.getUser({ id: customer.id })).status, 401)
      assert.strictEqual((await client.users.listUsers({})).status, 401)
    })

    void it("403 for a customer account", async() => {
      await loginAs(customer.email)
      assert.strictEqual((await client.users.getUser({ id: customer.id })).status, 403)
      assert.strictEqual((await client.users.listUsers({})).status, 403)
    })

    void it("200 for staff, never with the password hash; 404 on an unknown id", async() => {
      await loginAs(staff.email)

      const found = await client.users.getUser({ id: customer.id })
      assert.strictEqual(found.status, 200)
      assert.strictEqual(found.data.email, customer.email)
      assert.ok(!("passwordHash" in found.data))

      const missing = await client.users.getUser({ id: -1 })
      assert.strictEqual(missing.status, 404)

      const list = await client.users.listUsers({})
      assert.strictEqual(list.status, 200)
      assert.ok(list.data.some(({ id }) => id === customer.id))
      assert.ok(list.data.every(user => !("passwordHash" in user)))
    })
  })

  void describe("own account", () => {
    void it("updateMyProfile:200 trims the name, 400 on a blank one", async() => {
      const account = await createAccount("profile")
      await loginAs(account.email)

      const updated = await client.users.updateMyProfile({ name: "  Ada Lovelace  " })
      assert.strictEqual(updated.status, 200)
      assert.strictEqual(updated.data.name, "Ada Lovelace")
      assert.ok(!("passwordHash" in updated.data))

      const me = await client.auth.me({})
      assert.strictEqual(me.data.name, "Ada Lovelace")

      const blank = await client.users.updateMyProfile({ name: "   " })
      assert.strictEqual(blank.status, 400)
    })

    void it("updateMyProfile: saves the avatar colour, keeps it when omitted, 400 on an unknown one", async() => {
      const account = await createAccount("avatar")
      await loginAs(account.email)

      const recolored = await client.users.updateMyProfile({ name: "Avatar", avatarColor: "EMERALD" })
      assert.strictEqual(recolored.status, 200)
      assert.strictEqual(recolored.data.avatarColor, "EMERALD")

      const renamed = await client.users.updateMyProfile({ name: "Avatar renamed" })
      assert.strictEqual(renamed.data.avatarColor, "EMERALD")
      assert.strictEqual((await client.auth.me({})).data.avatarColor, "EMERALD")

      const unknown = await client.users.updateMyProfile({ name: "Avatar", avatarColor: "GOLD" as "BLUE" })
      assert.strictEqual(unknown.status, 400)
    })

    void it("changeMyPassword:400 on a wrong current password, 200 swaps it and ends other sessions", async() => {
      const account = await createAccount("password")
      await loginAs(account.email)
      const elsewhere = await loginElsewhere(account.email, PASSWORD)

      const wrong = await client.users.changeMyPassword({ currentPassword: "not-it", newPassword: "brand-new-pass" })
      assert.strictEqual(wrong.status, 400)

      const tooShort = await client.users.changeMyPassword({ currentPassword: PASSWORD, newPassword: "short" })
      assert.strictEqual(tooShort.status, 400)

      const changed = await client.users.changeMyPassword({ currentPassword: PASSWORD, newPassword: "brand-new-pass" })
      assert.strictEqual(changed.status, 200)
      assert.strictEqual(changed.data.endedSessions, 1)

      // this session stays, the other one is gone
      assert.strictEqual((await client.auth.me({})).status, 200)
      assert.strictEqual(await meStatusWith(elsewhere), 401)

      const oldLogin = await client.auth.login({ email: account.email, password: PASSWORD })
      assert.strictEqual(oldLogin.status, 401)
      const newLogin = await client.auth.login({ email: account.email, password: "brand-new-pass" })
      assert.strictEqual(newLogin.status, 200)
    })

    void it("endMyOtherSessions:200 signs out every other session, keeps this one", async() => {
      const account = await createAccount("sessions")
      await loginAs(account.email)
      const first = await loginElsewhere(account.email, PASSWORD)
      const second = await loginElsewhere(account.email, PASSWORD)

      const ended = await client.users.endMyOtherSessions({})
      assert.strictEqual(ended.status, 200)
      assert.strictEqual(ended.data.endedSessions, 2)

      assert.strictEqual((await client.auth.me({})).status, 200)
      assert.strictEqual(await meStatusWith(first), 401)
      assert.strictEqual(await meStatusWith(second), 401)
    })

    void describe("getMyStats", () => {
      let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>

      before(async() => {
        fixture = await createOrganizationFixture()
      })

      after(async() => {
        await fixture.cleanup()
      })

      // The admin writes an article and puts the member in a department.
      before(async() => {
        await loginAs(fixture.admin.email)
        const handler = { targetOrganizationId: fixture.organizationId }
        const department = await client.departments.createDepartment({ handler, name: "Stats desk" })
        assert.strictEqual(department.status, 200, "setup: creating a department")
        const assigned = await client.organizations.setOrganizationUserDepartments({
          handler,
          userId: fixture.member.id,
          departments: [{ departmentId: department.data.id, role: "MEMBER" }],
        })
        assert.strictEqual(assigned.status, 200, "setup: adding the member to the department")
        const article = await client.knowledge.createKnowledgeArticle({ handler, title: "Stats article", content: "Counted." })
        assert.strictEqual(article.status, 200, "setup: writing an article")
      })

      void it("counts the knowledge items its author wrote", async() => {
        await loginAs(fixture.admin.email)
        const { status, data } = await client.users.getMyStats({})
        assert.strictEqual(status, 200)
        assert.strictEqual(data.organizations, 1)
        assert.strictEqual(data.knowledgeItems, 1)
        assert.ok(data.activeSessions >= 1)
        assert.ok(!Number.isNaN(Date.parse(data.memberSince)))
      })

      void it("counts the departments a member belongs to", async() => {
        await loginAs(fixture.member.email)
        const { status, data } = await client.users.getMyStats({})
        assert.strictEqual(status, 200)
        assert.strictEqual(data.organizations, 1)
        assert.strictEqual(data.departments, 1)
        assert.strictEqual(data.knowledgeItems, 0)
      })
    })
  })
})
