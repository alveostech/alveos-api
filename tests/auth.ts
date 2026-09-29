import { describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"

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
})
