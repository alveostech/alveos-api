import { describe, it } from "node:test"
import assert from "node:assert"
import { createHash, randomBytes } from "node:crypto"
import client from "$sdk/client"
import env from "$env"
import service from "$utils/service"
import { OAUTH_CLIENT } from "$types/oauth"
import { createAccount, loginAs } from "./_fixtures"

const baseUrl = client.instance.defaults.baseURL ?? ""
const REDIRECT_URI = "http://localhost:9876/callback"

/** The browser's cookies for the API: the OIDC provider's own (`_interaction`, `_session`, ...). */
class CookieJar {
  readonly #cookies = new Map<string, string>()

  store(res: Response) {
    for (const cookie of res.headers.getSetCookie()) {
      const [pair = ""] = cookie.split(";")
      const separator = pair.indexOf("=")
      const name = pair.slice(0, separator)
      const value = pair.slice(separator + 1)
      // a cleared cookie comes back empty (and already expired)
      if (value) {
        this.#cookies.set(name, value)
      } else {
        this.#cookies.delete(name)
      }
    }
  }

  get header() {
    return [...this.#cookies].map(([name, value]) => `${name}=${value}`).join("; ")
  }
}

/** A GET the browser makes without following the redirect: returns where it would go next. */
const navigate = async(url: string, jar: CookieJar) => {
  const res = await fetch(url, { headers: { Cookie: jar.header }, redirect: "manual" })
  jar.store(res)
  const location = res.headers.get("location")
  assert.ok(location, `expected a redirect from ${url}, got ${res.status}`)
  return new URL(location, url)
}

const uidOf = (url: URL) => {
  assert.strictEqual(`${url.origin}${url.pathname}`, `${env.APP_BASE_URL}/oauth/authorize`)
  return url.searchParams.get("uid") ?? ""
}

/** Claude Code starting an authorization (PKCE), as the browser it opens would. */
const startAuthorization = async(jar: CookieJar) => {
  const verifier = randomBytes(32).toString("base64url")
  const params = new URLSearchParams({
    client_id: OAUTH_CLIENT.CLAUDE_CODE,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    state: "test-state",
  })
  const next = await navigate(`${baseUrl}/oidc/auth?${params.toString()}`, jar)
  return { verifier, uid: uidOf(next) }
}

/** The signed-in user going through the login prompt: back to the provider, then wherever it sends them. */
const completeLogin = async(uid: string, jar: CookieJar) => {
  const { status, data } = await client.oauth.loginOauthInteraction({ uid }, { headers: { Cookie: jar.header } })
  assert.strictEqual(status, 200)
  return navigate(data.redirectTo, jar)
}

const exchangeCode = async(callback: URL, verifier: string) => {
  assert.strictEqual(`${callback.origin}${callback.pathname}`, REDIRECT_URI)
  assert.strictEqual(callback.searchParams.get("state"), "test-state")

  const res = await fetch(`${baseUrl}/oidc/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: callback.searchParams.get("code") ?? "",
      redirect_uri: REDIRECT_URI,
      client_id: OAUTH_CLIENT.CLAUDE_CODE,
      code_verifier: verifier,
    }),
  })
  assert.strictEqual(res.status, 200)
  return await res.json() as { access_token: string, refresh_token?: string, scope?: string }
}

/** A user authorizing Claude Code from scratch (new browser): login, consent with `scopes`, token. */
const authorize = async(email: string, scopes: Parameters<typeof client.oauth.consentOauthInteraction>[0]["scopes"]) => {
  await loginAs(email)
  const jar = new CookieJar()
  const { verifier, uid } = await startAuthorization(jar)

  // what the /oauth/authorize page does first: the OIDC session is still anonymous here
  const loginDetails = await client.oauth.getOauthInteractionDetails({ uid }, { headers: { Cookie: jar.header } })
  assert.strictEqual(loginDetails.status, 200)
  assert.strictEqual(loginDetails.data.prompt, "login")

  const consentUid = uidOf(await completeLogin(uid, jar))
  const details = await client.oauth.getOauthInteractionDetails({ uid: consentUid }, { headers: { Cookie: jar.header } })
  assert.strictEqual(details.status, 200)
  assert.strictEqual(details.data.prompt, "consent")

  const consent = await client.oauth.consentOauthInteraction({ uid: consentUid, scopes }, { headers: { Cookie: jar.header } })
  assert.strictEqual(consent.status, 200)

  return exchangeCode(await navigate(consent.data.redirectTo, jar), verifier)
}

/** One JSON-RPC call to the MCP endpoint (stateless: no initialize needed). */
const mcpCall = (token: string | undefined, method: string, params: object = {}) => fetch(`${baseUrl}/mcp`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    ...token ? { Authorization: `Bearer ${token}` } : {},
  },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
})

void describe("mcp", () => {
  void it("mcp:401 without a token, pointing to the resource metadata", async() => {
    const res = await mcpCall(undefined, "tools/list")
    assert.strictEqual(res.status, 401)
    assert.match(res.headers.get("www-authenticate") ?? "", /resource_metadata=".+\/\.well-known\/oauth-protected-resource\/mcp"/)
  })

  void it("mcp:401 with an invalid token", async() => {
    const res = await mcpCall("not-a-jwt", "tools/list")
    assert.strictEqual(res.status, 401)
  })

  void it("discovery: resource metadata -> authorization server metadata", async() => {
    const resource = await fetch(`${baseUrl}/.well-known/oauth-protected-resource/mcp`)
    assert.strictEqual(resource.status, 200)
    const { authorization_servers: [issuer] } = await resource.json() as { authorization_servers: string[] }
    assert.strictEqual(issuer, `${env.API_BASE_URL}/oidc`)

    // both the OIDC and the RFC 8414 locations
    for (const url of [`${issuer}/.well-known/openid-configuration`, `${baseUrl}/.well-known/oauth-authorization-server/oidc`]) {
      const res = await fetch(url)
      assert.strictEqual(res.status, 200)
      const metadata = await res.json() as { issuer: string, authorization_endpoint: string, token_endpoint: string, code_challenge_methods_supported: string[] }
      assert.strictEqual(metadata.issuer, issuer)
      // built from the request's Host: they must point back to this API, port included
      assert.strictEqual(metadata.authorization_endpoint, `${issuer}/auth`)
      assert.strictEqual(metadata.token_endpoint, `${issuer}/token`)
      assert.ok(metadata.code_challenge_methods_supported.includes("S256"))
    }
  })

  void it("authorize -> token -> whoami, with no scope granted", async() => {
    const { id, email } = await createAccount("mcp-whoami")
    const { access_token: token, refresh_token: refreshToken } = await authorize(email, [])
    assert.ok(refreshToken)

    const list = await mcpCall(token, "tools/list")
    assert.strictEqual(list.status, 200)
    const { result: { tools } } = await list.json() as { result: { tools: { name: string }[] } }
    assert.ok(tools.some(tool => tool.name === "whoami"))

    const call = await mcpCall(token, "tools/call", { name: "whoami", arguments: {} })
    assert.strictEqual(call.status, 200)
    const { result } = await call.json() as { result: { structuredContent: { id: number, email: string, grantedScopes: string[], passwordHash?: string } } }
    assert.strictEqual(result.structuredContent.id, id)
    assert.strictEqual(result.structuredContent.email, email)
    assert.deepStrictEqual(result.structuredContent.grantedScopes, [])
    assert.strictEqual(result.structuredContent.passwordHash, undefined)
  })

  void it("the granted scopes end up in the token", async() => {
    const { email } = await createAccount("mcp-scopes")
    const { scope } = await authorize(email, ["users:read", "knowledge:read"])
    assert.deepStrictEqual(scope?.split(" ").sort(), ["knowledge:read", "users:read"])
  })

  void it("a second authorization reuses the grant: no consent asked", async() => {
    const { email } = await createAccount("mcp-reuse")
    await authorize(email, ["users:read"])

    // a new browser: no OIDC session to find the grant in, only the database
    const jar = new CookieJar()
    const { verifier, uid } = await startAuthorization(jar)
    const { scope } = await exchangeCode(await completeLogin(uid, jar), verifier)
    assert.strictEqual(scope, "users:read")
  })

  void it("interaction details:403 for another signed-in account", async() => {
    const { email } = await createAccount("mcp-owner")
    const other = await createAccount("mcp-other")

    await loginAs(email)
    const jar = new CookieJar()
    const { uid } = await startAuthorization(jar)
    const consentUid = uidOf(await completeLogin(uid, jar))

    await loginAs(other.email)
    const { status } = await client.oauth.getOauthInteractionDetails({ uid: consentUid }, { headers: { Cookie: jar.header } })
    assert.strictEqual(status, 403)
  })

  void it("mcp:401 once the user is blocked, even with a valid token", async() => {
    const { id, email } = await createAccount("mcp-blocked")
    const { access_token: token } = await authorize(email, [])

    await service("users").update(id, { blocked: true })
    const res = await mcpCall(token, "tools/list")
    assert.strictEqual(res.status, 401)
  })
})
