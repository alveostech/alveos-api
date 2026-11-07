import type { FastifyReply } from "fastify"

/**
 * Turns the reply into a stream of Server-Sent Events, written by hand from here: the headers the hooks
 * set (CORS, session cookie) are kept. `send` stops writing once the person has left (`closed`).
 */
export const openEventStream = (reply: FastifyReply) => {
  reply.hijack()
  for (const [name, value] of Object.entries(reply.getHeaders())) {
    if (value !== undefined) {
      reply.raw.setHeader(name, value)
    }
  }
  reply.raw.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
    connection: "keep-alive",
  })
  let closed = false
  const listeners: (() => void)[] = []
  reply.raw.on("close", () => {
    closed = true
    listeners.forEach(listener => listener())
  })

  return {
    send: (event: string, data: unknown) => {
      if (!closed) {
        reply.raw.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
      }
    },
    end: () => {
      if (!closed) {
        reply.raw.end()
      }
    },
    /** Hears the person leave (the page closed or reloaded). */
    onClose: (listener: () => void) => listeners.push(listener),
  }
}
