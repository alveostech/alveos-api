import { after, describe, it } from "node:test"
import assert from "node:assert"
import { createHash, randomBytes } from "node:crypto"
import client from "$sdk/client"
import env from "$env"
import service from "$utils/service"
import { OAUTH_CLIENT } from "$types/oauth"
import { KNOWLEDGE_INDEX_STATUS } from "$types/knowledge"
import { postgresInstance } from "$utils/drizzle/instance"
import { indexPendingItems } from "$utils/knowledgeIndex/worker"
import { createAccount, createOrganizationFixture, loginAs, uniqueEmail } from "./_fixtures"

// file-level: runs once both suites are done. An open pool keeps this test process alive forever
after(async() => {
  await postgresInstance.end()
})

const baseUrl = client.instance.defaults.baseURL ?? ""

type TestClient = { id: OAUTH_CLIENT, redirectUri: string }

// native: oidc-provider asks a native client for consent on every authorization (RFC 8252)
const CLAUDE_CODE: TestClient = { id: OAUTH_CLIENT.CLAUDE_CODE, redirectUri: "http://localhost:9876/callback" }
// web: a later authorization reuses the grant, no consent asked
const CLAUDE_WEB: TestClient = { id: OAUTH_CLIENT.CLAUDE, redirectUri: "https://claude.ai/api/mcp/auth_callback" }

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

/** A client starting an authorization (PKCE), as the browser it opens would. */
const startAuthorization = async(jar: CookieJar, testClient: TestClient) => {
  const verifier = randomBytes(32).toString("base64url")
  const params = new URLSearchParams({
    client_id: testClient.id,
    redirect_uri: testClient.redirectUri,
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

const exchangeCode = async(callback: URL, verifier: string, testClient: TestClient) => {
  assert.strictEqual(`${callback.origin}${callback.pathname}`, testClient.redirectUri)
  assert.strictEqual(callback.searchParams.get("state"), "test-state")
  // an authorization the provider refused comes back with an error instead of a code
  assert.strictEqual(callback.searchParams.get("error"), null, callback.searchParams.get("error_description") ?? "")

  const res = await fetch(`${baseUrl}/oidc/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: callback.searchParams.get("code") ?? "",
      redirect_uri: testClient.redirectUri,
      client_id: testClient.id,
      code_verifier: verifier,
    }),
  })
  assert.strictEqual(res.status, 200)
  return await res.json() as { access_token: string, refresh_token?: string, scope?: string }
}

/** A user authorizing a client (Claude Code by default) from scratch (new browser): login, consent with `scopes`, token. */
const authorize = async(
  email: string,
  scopes: Parameters<typeof client.oauth.consentOauthInteraction>[0]["scopes"],
  testClient: TestClient = CLAUDE_CODE,
) => {
  await loginAs(email)
  const jar = new CookieJar()
  const { verifier, uid } = await startAuthorization(jar, testClient)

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

  return exchangeCode(await navigate(consent.data.redirectTo, jar), verifier, testClient)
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

const listToolNames = async(token: string) => {
  const res = await mcpCall(token, "tools/list")
  assert.strictEqual(res.status, 200)
  const { result: { tools } } = await res.json() as { result: { tools: { name: string }[] } }
  return tools.map(({ name }) => name)
}

type ToolResult<T> = { isError?: boolean, content: { text: string }[], structuredContent: T }

/** Calls a tool the token was granted: a refusal comes back as `isError`, not as a JSON-RPC error. */
const callTool = async<T = Record<string, unknown>>(token: string, name: string, args: object = {}) => {
  const res = await mcpCall(token, "tools/call", { name, arguments: args })
  assert.strictEqual(res.status, 200)
  const { result } = await res.json() as { result: ToolResult<T> }
  return result
}

const assertForbidden = (result: ToolResult<unknown>) => {
  assert.strictEqual(result.isError, true)
  assert.match(result.content[0]?.text ?? "", /^Forbidden/)
}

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
    // plus the base scope, always granted
    assert.deepStrictEqual(scope?.split(" ").sort(), ["knowledge:read", "mcp", "users:read"])
  })

  void it("a client asking for specific scopes still gets the base scope", async() => {
    const { email } = await createAccount("mcp-explicit-scope")
    await loginAs(email)
    const jar = new CookieJar()
    const verifier = randomBytes(32).toString("base64url")
    const params = new URLSearchParams({
      client_id: CLAUDE_CODE.id,
      redirect_uri: CLAUDE_CODE.redirectUri,
      response_type: "code",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      state: "test-state",
      scope: "users:read",
    })
    const uid = uidOf(await navigate(`${baseUrl}/oidc/auth?${params.toString()}`, jar))
    const consentUid = uidOf(await completeLogin(uid, jar))

    // the user ticks nothing: the authorization still goes through, with the base scope only
    const consent = await client.oauth.consentOauthInteraction({ uid: consentUid, scopes: [] }, { headers: { Cookie: jar.header } })
    const { scope } = await exchangeCode(await navigate(consent.data.redirectTo, jar), verifier, CLAUDE_CODE)
    assert.strictEqual(scope, "mcp")
  })

  void it("a second authorization of a web client reuses the grant: no consent asked", async() => {
    const { email } = await createAccount("mcp-reuse")
    await authorize(email, ["users:read"], CLAUDE_WEB)

    // a new browser: no OIDC session to find the grant in, only the database
    const jar = new CookieJar()
    const { verifier, uid } = await startAuthorization(jar, CLAUDE_WEB)
    const { scope } = await exchangeCode(await completeLogin(uid, jar), verifier, CLAUDE_WEB)
    assert.deepStrictEqual(scope?.split(" ").sort(), ["mcp", "users:read"])
  })

  void it("interaction details:403 for another signed-in account", async() => {
    const { email } = await createAccount("mcp-owner")
    const other = await createAccount("mcp-other")

    await loginAs(email)
    const jar = new CookieJar()
    const { uid } = await startAuthorization(jar, CLAUDE_CODE)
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

void describe("mcp tools", () => {
  void it("tools/list: only the tools of the granted scopes", async() => {
    const { email } = await createAccount("mcp-tools-scopes")
    const { access_token: token } = await authorize(email, ["organizations:read"])

    const names = await listToolNames(token)
    // scope-free tools are always there
    assert.ok(names.includes("whoami"))
    assert.ok(names.includes("get_my_stats"))
    assert.ok(names.includes("list_organization_users"))
    assert.ok(!names.includes("invite_organization_user"))
    assert.ok(!names.includes("list_department_users"))
    assert.ok(!names.includes("create_department"))
    assert.ok(!names.includes("update_my_profile"))
    assert.ok(!names.includes("search_knowledge"))
  })

  void it("organizations: a member reads, only an admin manages", async() => {
    const { organizationId, admin, member, cleanup } = await createOrganizationFixture()
    try {
      const scopes = ["organizations:read", "organizations:write"] as const
      const { access_token: memberToken } = await authorize(member.email, [...scopes])
      const { access_token: adminToken } = await authorize(admin.email, [...scopes])

      const list = await callTool<{ items: { id: number }[] }>(memberToken, "list_organization_users", { organizationId })
      assert.ok(!list.isError)
      assert.deepStrictEqual(list.structuredContent.items.map(({ id }) => id).sort(), [admin.id, member.id].sort())

      assertForbidden(await callTool(memberToken, "get_organization_summary", { organizationId }))
      assertForbidden(await callTool(memberToken, "update_organization_user", { organizationId, userId: admin.id, blocked: true }))

      const promoted = await callTool<{ role: string }>(adminToken, "update_organization_user", { organizationId, userId: member.id, role: "ADMIN" })
      assert.ok(!promoted.isError)
      assert.strictEqual(promoted.structuredContent.role, "ADMIN")

      // the route's own rules apply too
      const self = await callTool(adminToken, "remove_organization_user", { organizationId, userId: admin.id })
      assert.strictEqual(self.isError, true)
      assert.match(self.content[0]?.text ?? "", /yourself/)
    } finally {
      await cleanup()
    }
  })

  void it("unknown arguments are rejected, not ignored", async() => {
    const { email } = await createAccount("mcp-tools-strict")
    const { access_token: token } = await authorize(email, ["users:write"])

    const res = await mcpCall(token, "tools/call", { name: "update_my_profile", arguments: { name: "Strict", avatarColour: "PINK" } })
    const body = await res.json() as { result?: { isError?: boolean }, error?: object }
    // the SDK reports invalid arguments as an error result or a JSON-RPC error
    assert.ok(body.error ?? body.result?.isError, "expected the call to be refused")
  })

  void it("organizations: no access to another organization", async() => {
    const own = await createOrganizationFixture()
    const other = await createOrganizationFixture()
    try {
      const { access_token: token } = await authorize(own.admin.email, ["organizations:read", "organizations:write"])

      assertForbidden(await callTool(token, "list_organization_users", { organizationId: other.organizationId }))
      assertForbidden(await callTool(token, "remove_organization_user", { organizationId: other.organizationId, userId: other.member.id }))
    } finally {
      await Promise.all([own.cleanup(), other.cleanup()])
    }
  })

  void it("organizations: an admin invites someone new", async() => {
    const { organizationId, admin, cleanup } = await createOrganizationFixture()
    try {
      const { access_token: token } = await authorize(admin.email, ["organizations:write"])

      const invite = await callTool<{ status: string }>(token, "invite_organization_user", {
        organizationId,
        name: "Invited by MCP",
        email: uniqueEmail("mcp-invite"),
        role: "MEMBER",
        departments: [],
      })
      assert.ok(!invite.isError)
      assert.strictEqual(invite.structuredContent.status, "INVITED")
    } finally {
      await cleanup()
    }
  })

  void it("departments: an admin manages them, a member can't", async() => {
    const { organizationId, admin, member, cleanup } = await createOrganizationFixture()
    try {
      const scopes = ["departments:read", "departments:write"] as const
      const { access_token: memberToken } = await authorize(member.email, [...scopes])
      const { access_token: adminToken } = await authorize(admin.email, [...scopes])

      assertForbidden(await callTool(memberToken, "create_department", { organizationId, name: "Sales" }))

      const created = await callTool<{ id: number, name: string }>(adminToken, "create_department", { organizationId, name: "  Sales  " })
      assert.ok(!created.isError)
      assert.strictEqual(created.structuredContent.name, "Sales")
      const departmentId = created.structuredContent.id

      const duplicate = await callTool(adminToken, "create_department", { organizationId, name: "Sales" })
      assert.strictEqual(duplicate.isError, true)

      const renamed = await callTool<{ name: string }>(adminToken, "rename_department", { departmentId, name: "Marketing" })
      assert.strictEqual(renamed.structuredContent.name, "Marketing")

      const added = await callTool<{ addedUserIds: number[] }>(adminToken, "add_department_users", { departmentId, userIds: [member.id], role: "MEMBER" })
      assert.deepStrictEqual(added.structuredContent.addedUserIds, [member.id])

      // a department member isn't a department admin
      assertForbidden(await callTool(memberToken, "list_department_users", { departmentId }))

      const users = await callTool<{ items: { id: number, role: string }[] }>(adminToken, "list_department_users", { departmentId })
      assert.deepStrictEqual(users.structuredContent.items.map(({ id, role }) => ({ id, role })), [{ id: member.id, role: "MEMBER" }])

      assert.ok(!(await callTool(adminToken, "archive_department", { organizationId, departmentId })).isError)
      const deleted = await callTool<{ id: number }>(adminToken, "delete_department", { organizationId, departmentId })
      assert.strictEqual(deleted.structuredContent.id, departmentId)
    } finally {
      await cleanup()
    }
  })

  void it("knowledge: search finds indexed passages and reading gives the full text, only in the spaces the user reads", async() => {
    const { organizationId, admin, member, cleanup } = await createOrganizationFixture()
    const other = await createOrganizationFixture()
    try {
      // made-up words: with the fake embeddings (tests), a shared word is what makes a match
      const orgWord = `wombat${Date.now().toString(36)}`
      const departmentWord = `pangolin${Date.now().toString(36)}`

      await loginAs(admin.email)
      const { data: department } = await client.departments.createDepartment({ handler: { targetOrganizationId: organizationId }, name: "Research" })
      const { data: orgArticle } = await client.knowledge.createKnowledgeArticle({
        handler: { targetOrganizationId: organizationId },
        title: "Fauna",
        content: `# Diet\n\nThe ${orgWord} eats roots.`,
      })
      const { data: departmentArticle } = await client.knowledge.createKnowledgeArticle({
        handler: { targetDepartmentId: department.id },
        title: "Internal",
        content: `The ${departmentWord} study.`,
      })

      // works the indexing queue from here too, rather than waiting for the dev server's worker
      const knowledgeItemsService = service("knowledgeItems")
      for (let attempt = 0; attempt < 30; attempt++) {
        await indexPendingItems()
        const items = await knowledgeItemsService.mGet([orgArticle.id, departmentArticle.id])
        if (items.every(item => item?.indexStatus === KNOWLEDGE_INDEX_STATUS.INDEXED)) {
          break
        }
        await new Promise(resolve => setTimeout(resolve, 500))
      }

      type SearchResult = { results: { id: number, passages: { headingPath: string | null, text: string }[] }[] }
      const { access_token: memberToken } = await authorize(member.email, ["knowledge:read"])
      const { access_token: adminToken } = await authorize(admin.email, ["knowledge:read"])

      const found = await callTool<SearchResult>(memberToken, "search_knowledge", { organizationId, query: orgWord })
      assert.ok(!found.isError)
      const result = found.structuredContent.results.find(({ id }) => id === orgArticle.id)
      assert.ok(result, "the organization's article is found")
      assert.deepStrictEqual(result.passages[0], { headingPath: "Diet", text: `The ${orgWord} eats roots.` })

      // the member isn't in the department: its article stays out, the admin finds it
      const hidden = await callTool<SearchResult>(memberToken, "search_knowledge", { organizationId, query: departmentWord })
      assert.ok(!hidden.structuredContent.results.some(({ id }) => id === departmentArticle.id))
      const adminSearch = await callTool<SearchResult>(adminToken, "search_knowledge", { organizationId, query: departmentWord })
      assert.ok(adminSearch.structuredContent.results.some(({ id }) => id === departmentArticle.id))

      assertForbidden(await callTool(memberToken, "search_knowledge", { organizationId: other.organizationId, query: orgWord }))

      // reading in full: an article's Markdown, a document's text from its file, nothing outside the user's spaces
      type ReadResult = { type: string, text: string | null, totalLength: number, nextOffset: number | null }
      const article = await callTool<ReadResult>(memberToken, "read_knowledge_item", { organizationId, itemId: orgArticle.id })
      assert.ok(!article.isError)
      assert.strictEqual(article.structuredContent.text, `# Diet\n\nThe ${orgWord} eats roots.`)
      assert.strictEqual(article.structuredContent.nextOffset, null)

      const fromOffset = await callTool<ReadResult>(memberToken, "read_knowledge_item", { organizationId, itemId: orgArticle.id, offset: 8 })
      assert.strictEqual(fromOffset.structuredContent.text, `The ${orgWord} eats roots.`)

      await loginAs(admin.email)
      const content = "Field notes.\n\nSecond paragraph."
      const created = await client.knowledge.createKnowledgeDocument({
        handler: { targetOrganizationId: organizationId },
        title: "notes.txt",
        mimeType: "text/plain",
        size: Buffer.byteLength(content),
      })
      await fetch(created.data.uploadUrl, { method: "PUT", headers: { "Content-Type": "text/plain" }, body: content })
      await client.knowledge.confirmKnowledgeDocumentUpload({ handler: { targetOrganizationId: organizationId }, itemId: created.data.item.id })
      const document = await callTool<ReadResult>(memberToken, "read_knowledge_item", { organizationId, itemId: created.data.item.id })
      assert.ok(!document.isError)
      assert.deepStrictEqual(
        { type: document.structuredContent.type, text: document.structuredContent.text },
        { type: "DOCUMENT", text: content },
      )

      const outside = await callTool(memberToken, "read_knowledge_item", { organizationId, itemId: departmentArticle.id })
      assert.strictEqual(outside.isError, true)
      assert.match(outside.content[0]?.text ?? "", /not found/)
    } finally {
      await cleanup()
      await other.cleanup()
    }
  })

  void it("users: update my profile, get my stats", async() => {
    const { email } = await createAccount("mcp-profile")
    const { access_token: token } = await authorize(email, ["users:write"])

    const updated = await callTool<{ name: string, avatarColor: string, passwordHash?: string }>(token, "update_my_profile", { name: "  Renamed  ", avatarColor: "PINK" })
    assert.ok(!updated.isError)
    assert.strictEqual(updated.structuredContent.name, "Renamed")
    assert.strictEqual(updated.structuredContent.avatarColor, "PINK")
    assert.strictEqual(updated.structuredContent.passwordHash, undefined)

    const stats = await callTool<{ organizations: number }>(token, "get_my_stats")
    assert.strictEqual(stats.structuredContent.organizations, 0)
  })
})
