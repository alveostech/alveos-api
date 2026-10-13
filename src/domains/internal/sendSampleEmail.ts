import { sendTemplateEmail } from "$emails/index"
import { JsonSchemaFastifyInstance } from "$types"

export default (server: JsonSchemaFastifyInstance) => {
  server.route({
    method: "POST",
    url: "/emails/send-sample",
    schema: {
      tags: ["internal"],
      operationId: "internalSendSampleEmail",
      summary: "[dev] Send the sample email (in the request's Accept-Language) to check rendering and delivery",
      body: {
        type: "object",
        properties: {
          to: { type: "string", format: "email" },
        },
        required: ["to"],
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
      await sendTemplateEmail({ to: req.body.to, template: "SampleEmail", params: undefined })
      return reply.send({ message: "Sent" })
    },
  })
}
