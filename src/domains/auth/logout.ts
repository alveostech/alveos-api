import { JsonSchemaFastifyInstance } from "$types"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/logout",
    // public on purpose: a client whose session already expired must still be able to log out,
    // so the marker cookie it holds gets cleared (done for every response without a session)
    schema: {
      tags: ["auth"],
      operationId: "logout",
      summary: "Log out the current session",
      body: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      response: {
        200: {
          type: "object",
          properties: {
            message: { type: "string" },
          },
          required: ["message"],
          additionalProperties: false,
        },
      },
    },
    handler: async(req, reply) => {
      if (req.session.userId !== undefined) {
        await req.session.destroy()
      }
      return reply.send({ message: "Logged out" })
    },
  })
}
