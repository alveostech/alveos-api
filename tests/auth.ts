import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import env from "$env"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"

// The SDK's axios instance has no cookie jar, so the session cookie set by
// `login` must be captured and replayed manually on subsequent calls.
let sessionCookie: string | undefined

client.instance.interceptors.request.use(config => {
  if (sessionCookie) {
    config.headers.set("Cookie", sessionCookie)
  }
  return config
})

// Login also sets the `is_authenticated` marker cookie, so pick the session one by name
// (`sessionId`, @fastify/session's default cookie name).
client.instance.interceptors.response.use(res => {
  const setCookie = res.headers["set-cookie"]
  const session = setCookie?.find(cookie => cookie.startsWith("sessionId="))
  if (session) {
    sessionCookie = session.split(";")[0]
  }
  return res
})

void describe("auth", () => {
  void it("signup -> login -> me -> logout -> me", async() => {
    const email = `test-${Date.now()}@example.com`
    const password = "password123"

    const signupRes = await client.auth.signup({ name: "Test User", email, password })
    assert.strictEqual(signupRes.status, 200)

    const loginRes = await client.auth.login({ email, password })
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

  void it("signup:409 on duplicate email", async() => {
    const email = `test-${Date.now()}@example.com`
    const password = "password123"

    const first = await client.auth.signup({ name: "Test User", email, password })
    assert.strictEqual(first.status, 200)

    const second = await client.auth.signup({ name: "Test User", email, password })
    assert.strictEqual(second.status, 409)
  })

  void it("login:401 on invalid credentials", async() => {
    const { status } = await client.auth.login({ email: "nobody@example.com", password: "wrong" })
    assert.strictEqual(status, 401)
  })

  void it("me:401 without a session", async() => {
    const { status } = await client.auth.me({})
    assert.strictEqual(status, 401)
  })

  void it("emails: stored lowercase, matched in any case, 400 when not an email", async() => {
    const local = `Case-${Date.now()}`
    const signupRes = await client.auth.signup({ name: "Case", email: `${local}@Example.COM`, password: "password123" })
    assert.strictEqual(signupRes.status, 200)
    assert.strictEqual(signupRes.data.email, `${local.toLowerCase()}@example.com`)

    const duplicate = await client.auth.signup({ name: "Case", email: `${local.toUpperCase()}@EXAMPLE.com`, password: "password123" })
    assert.strictEqual(duplicate.status, 409)

    const loginRes = await client.auth.login({ email: `${local.toUpperCase()}@example.com`, password: "password123" })
    assert.strictEqual(loginRes.status, 200)

    const notAnEmail = await client.auth.signup({ name: "Case", email: "not-an-email", password: "password123" })
    assert.strictEqual(notAnEmail.status, 400)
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
  // shared interceptor above would overwrite.
  void describe("session cookies", () => {
    const password = "password123"
    let email: string

    before(async() => {
      email = `cookies-${Date.now()}@example.com`
      const { status } = await client.auth.signup({ name: "Cookies", email, password })
      assert.strictEqual(status, 200, "setup: signing up")
    })

    after(async() => {
      await postgresInstance.end()
    })

    void it("login gives a new session id every time, and the previous one stops working", async() => {
      const first = await post("/auth/login", { email, password })
      const firstSession = cookie(first.cookies, "sessionId")
      assert.ok(firstSession)

      const second = await post("/auth/login", { email, password }, firstSession)
      const secondSession = cookie(second.cookies, "sessionId")
      assert.ok(secondSession)
      assert.notStrictEqual(secondSession, firstSession)

      assert.strictEqual((await post("/auth/me", {}, firstSession)).status, 401)
      assert.strictEqual((await post("/auth/me", {}, secondSession)).status, 200)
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
      const blockedEmail = `blocked-${Date.now()}@example.com`
      const signup = await client.auth.signup({ name: "Blocked", email: blockedEmail, password })
      const login = await post("/auth/login", { email: blockedEmail, password })
      const session = cookie(login.cookies, "sessionId")
      assert.strictEqual((await post("/auth/me", {}, session)).status, 200)

      await service("users").update(signup.data.id, { blocked: true })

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
