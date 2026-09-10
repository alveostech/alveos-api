import type { FastifyReply, FastifyRequest } from "fastify"

export default async function requireAuth(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!req.user) {
    reply.status(401).send({ message: "Unauthorized" })
  }
}
