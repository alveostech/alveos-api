import env from "$env"

/**
 * Route `config.rateLimit` for endpoints that check credentials (login, signup): slows down
 * password guessing and account-creation floods. Counted per IP, in memory (one API instance).
 */
export const authRateLimit = {
  max: env.AUTH_RATE_LIMIT_MAX,
  timeWindow: "15 minutes",
}

/** The 429 the rate limiter answers with, as a route response schema. */
export const tooManyRequestsSchema = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
} as const
