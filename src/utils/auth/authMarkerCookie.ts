import type { FastifyReply } from "fastify"
import env from "$env"

/**
 * Non-httpOnly companion to the session cookie: carries no sensitive data,
 * only signals "there is an active session" so frontends (e.g. Next.js
 * middleware) can gate routes without an API round-trip.
 */
export const AUTH_MARKER_COOKIE = "is_authenticated"

export const setAuthMarkerCookie = (reply: FastifyReply): void => {
  reply.setCookie(AUTH_MARKER_COOKIE, "1", {
    httpOnly: false,
    sameSite: "lax",
    secure: env.ENVIRONMENT === "production",
    maxAge: env.SESSION_MAX_AGE_DAYS * 24 * 60 * 60,
    path: "/",
  })
}

export const clearAuthMarkerCookie = (reply: FastifyReply): void => {
  reply.clearCookie(AUTH_MARKER_COOKIE, { path: "/" })
}
