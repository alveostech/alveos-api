/** Why a domain action refused: the status a route answers with, and the message for both route and MCP tool. */
export type ActionError<Status extends 400 | 403 | 404 | 409 = 400 | 403 | 404 | 409> = {
  status: Status
  message: string
}

/**
 * What a domain action shared by a route and an MCP tool returns: its data, or why it refused.
 * Each caller translates it: the route into a reply, the tool into a tool result.
 */
export type ActionResult<T> = { data: T, error?: never } | { data?: never, error: ActionError }

export const ok = <T>(data: T): { data: T, error?: never } => ({ data })

// the literal status is kept, so a route only sees the statuses its action can fail with
export const fail = <Status extends ActionError["status"]>(status: Status, message: string): { data?: never, error: ActionError<Status> } =>
  ({ error: { status, message } })
