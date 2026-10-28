// Shared setup for tests that need an organization with members (no tests of its own).
// Each suite creates its own organization and accounts, independent of the seed.
import client from "$sdk/client"
import service from "$utils/service"
import { ORGANIZATION_USER_ROLE } from "$types/organizations"
import { hashPassword } from "$utils/auth/password"

// The SDK's axios instance has no cookie jar, so the session cookie set by
// `login` must be captured and replayed manually on subsequent calls.
let sessionCookie: string | undefined

// Cookies passed on a single call (e.g. the OIDC provider's `_interaction`) are kept next to the session.
client.instance.interceptors.request.use(config => {
  const callCookies = config.headers.get("Cookie")
  const cookies = [sessionCookie, typeof callCookies === "string" ? callCookies : undefined].filter(Boolean)
  if (cookies.length) {
    config.headers.set("Cookie", cookies.join("; "))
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

export const PASSWORD = "password123"

/** Switches the SDK's session to the given account. */
export const loginAs = async(email: string) => {
  sessionCookie = undefined
  const { status } = await client.auth.login({ email, password: PASSWORD })
  if (status !== 200) {
    throw new Error(`Login as ${email} failed with status ${status}`)
  }
}

const baseUrl = client.instance.defaults.baseURL ?? ""

/** Logs in outside the SDK, as another browser would: returns that session's cookie. */
export const loginElsewhere = async(email: string, password: string) => {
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
export const meStatusWith = async(cookie: string) => {
  const res = await fetch(`${baseUrl}/auth/me`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: "{}",
  })
  return res.status
}

/** Drops the SDK's session: the next calls are anonymous. */
export const logout = () => {
  sessionCookie = undefined
}

/** A unique test email address. */
export const uniqueEmail = (label: string) => `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`

/**
 * A fresh, completed account (password `PASSWORD`), in no organization. Inserted directly:
 * there's no signup route, accounts normally come from an invite.
 */
export const createAccount = async(label: string) => {
  const email = uniqueEmail(label)
  const user = await service("users").insert({ name: label, email, passwordHash: await hashPassword(PASSWORD) })
  return { id: user.id, email }
}

/**
 * An organization with one admin and one member, created directly through the services
 * (there's no route to create organizations yet). Accounts go through the SDK's signup.
 * `cleanup` deletes the organization; memberships and departments go with it (cascade).
 */
export const createOrganizationFixture = async() => {
  const admin = await createAccount("org-admin")
  const member = await createAccount("org-member")

  const organization = await service("organizations").insert({ name: `Test organization ${Date.now()}` })
  await service("organizationUsers").insert([
    { organizationId: organization.id, userId: admin.id, role: ORGANIZATION_USER_ROLE.ADMIN },
    { organizationId: organization.id, userId: member.id, role: ORGANIZATION_USER_ROLE.MEMBER },
  ])

  return {
    organizationId: organization.id,
    admin,
    member,
    cleanup: async() => {
      await service("organizations").delete(organization.id)
    },
  }
}

/** One more account, made a plain member of the organization — for tests that need a third person. */
export const addOrganizationMember = async(organizationId: number, label: string) => {
  const account = await createAccount(label)
  await service("organizationUsers").insert({
    organizationId,
    userId: account.id,
    role: ORGANIZATION_USER_ROLE.MEMBER,
  })
  return account
}
