import type { FastifyReply, FastifyRequest } from "fastify"
import type { Interaction } from "oidc-provider"
import { oidcProvider } from "$utils/oidc/provider"

/** Body shared by every interaction route: the `uid` the frontend got in its /oauth/authorize URL. */
export const interactionBody = {
  type: "object",
  properties: {
    uid: { type: "string" },
  },
  required: ["uid"],
  additionalProperties: false,
} as const

export const messageResponse = {
  type: "object",
  properties: {
    message: { type: "string" },
  },
  required: ["message"],
  additionalProperties: false,
} as const

/**
 * The pending interaction, read from the provider's `_interaction` cookie the browser sends along.
 * `null` when it's expired, missing, or isn't the one the page was opened for.
 */
export const loadInteraction = async(req: FastifyRequest, reply: FastifyReply, uid: string): Promise<Interaction | null> => {
  try {
    const interaction = await oidcProvider.interactionDetails(req.raw, reply.raw)
    return interaction.uid === uid ? interaction : null
  } catch {
    return null
  }
}
