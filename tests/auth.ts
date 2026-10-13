import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import env from "$env"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { PASSWORD, createAccount, logout } from "./_fixtures"

void describe("auth", () => {
  void it("login -> me -> logout -> me", async() => {
    const { email } = await createAccount("login")

    const loginRes = await client.auth.login({ email, password: PASSWORD })
    assert.strictEqual(loginRes.status, 200)
    assert.strictEqual(loginRes.data.email, email)

    const meRes = await client.auth.me({})
    assert.strictEqual(meRes.status, 200)
    assert.strictEqual(meRes.data.email, email)

    const logoutRes = await client.auth.logout({})
    assert.strictEqual(logoutRes.status, 200)

    const meAfterLogoutRes = await client.auth.me({})
    assert.strictEqual(meAfterLogoutRes.status, 401)
  })

  void it("login:401 on invalid credentials", async() => {
    const { status } = await client.auth.login({ email: "nobody@example.com", password: "wrong" })
    assert.strictEqual(status, 401)
  })

  void it("me:401 without a session", async() => {
    logout()
    const { status } = await client.auth.me({})
    assert.strictEqual(status, 401)
  })

  void it("login matches the email in any case", async() => {
    const { email } = await createAccount("case")
    const { status } = await client.auth.login({ email: email.toUpperCase(), password: PASSWORD })
    assert.strictEqual(status, 200)
  })

  // Browsers send this before every JSON POST; Node's fetch never does, so it's sent by hand.
  void it("CORS preflight:204 with the allowed origin, even with a marker cookie", async() => {
    const res = await fetch(`${baseUrl}/auth/me`, {
      method: "OPTIONS",
      headers: {
        Origin: env.CORS_ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
        Cookie: "is_authenticated=1",
      },
    })
    assert.strictEqual(res.status, 204)
    assert.strictEqual(res.headers.get("access-control-allow-origin"), env.CORS_ORIGIN)
  })

  // Cookie-level checks go through fetch: they send and read specific cookies, which the SDK's
  // shared interceptor (tests/_fixtures.ts) would overwrite.
  void describe("session cookies", () => {
    const password = PASSWORD
    let email: string

    before(async() => {
      email = (await createAccount("cookies")).email
    })

    after(async() => {
      await postgresInstance.end()
    })

    void it("login, invite and reset routes refuse a signed-in caller (403); the session stays", async() => {
      const login = await post("/auth/login", { email, password })
      const session = cookie(login.cookies, "sessionId")
      assert.ok(session)

      // valid bodies: the body is validated before the security check runs
      const guestOnly: [string, object][] = [
        ["/auth/login", { email, password }],
        ["/auth/invite", { code: "unused" }],
        ["/auth/complete-account", { code: "unused", name: "Someone", password: "password123" }],
        ["/auth/password-reset/request", { email }],
        ["/auth/password-reset/confirm", { code: "unused", password: "password123" }],
      ]
      for (const [path, body] of guestOnly) {
        assert.strictEqual((await post(path, body, session)).status, 403, path)
      }

      assert.strictEqual((await post("/auth/me", {}, session)).status, 200)
    })

    void it("the marker cookie is renewed on signed-in responses and cleared once the session is gone", async() => {
      const login = await post("/auth/login", { email, password })
      const session = cookie(login.cookies, "sessionId")
      assert.strictEqual(cookie(login.cookies, "is_authenticated"), "is_authenticated=1")

      const me = await post("/auth/me", {}, session)
      assert.strictEqual(cookie(me.cookies, "is_authenticated"), "is_authenticated=1")

      const logout = await post("/auth/logout", {}, `${session}; is_authenticated=1`)
      assert.strictEqual(logout.status, 200)
      assert.strictEqual(cookie(logout.cookies, "is_authenticated"), "is_authenticated=")

      // logging out again with the now dead session still clears a leftover marker
      const again = await post("/auth/logout", {}, `${session}; is_authenticated=1`)
      assert.strictEqual(again.status, 200)
      assert.strictEqual(cookie(again.cookies, "is_authenticated"), "is_authenticated=")
    })

    void it("a blocked account loses its open sessions right away", async() => {
      const blocked = await createAccount("blocked")
      const blockedEmail = blocked.email
      const login = await post("/auth/login", { email: blockedEmail, password })
      const session = cookie(login.cookies, "sessionId")
      assert.strictEqual((await post("/auth/me", {}, session)).status, 200)

      await service("users").update(blocked.id, { blocked: true })

      const me = await post("/auth/me", {}, `${session}; is_authenticated=1`)
      assert.strictEqual(me.status, 401)
      assert.strictEqual(cookie(me.cookies, "is_authenticated"), "is_authenticated=")

      const relogin = await post("/auth/login", { email: blockedEmail, password })
      assert.strictEqual(relogin.status, 401)
    })
  })
})

const baseUrl = client.instance.defaults.baseURL ?? ""

/** A POST outside the SDK, with exactly the given cookies; returns the status and the cookies set. */
const post = async(path: string, body: object, cookies?: string) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(cookies && { Cookie: cookies }) },
    body: JSON.stringify(body),
  })
  return { status: res.status, cookies: res.headers.getSetCookie() }
}

/** `name=value` of a cookie set by a response, without its attributes. The last one wins, as in browsers. */
const cookie = (setCookies: string[], name: string) =>
  setCookies.findLast(setCookie => setCookie.startsWith(`${name}=`))?.split(";")[0]
