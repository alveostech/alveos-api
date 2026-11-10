import type { CallToolResult, McpServer, ServerContext, StandardSchemaWithJSON, ToolAnnotations, ToolCallback } from "@modelcontextprotocol/server"
import type { SecurityNode } from "$types"
import type { OAUTH_SCOPE } from "$types/oauth"
import type { ActionResult } from "$utils/actionResult"
import { type HandlerTarget, archivedDepartmentError, isAuthorized, isInArchivedDepartment, isReadOperation } from "$utils/auth/securityHook"
import { isInSuspendedOrganization, suspendedOrganizationError } from "$utils/organizationSuspension"
import type { McpContext } from "../context"

type ScopedTool<Input extends StandardSchemaWithJSON | undefined> = {
  name: string
  title: string
  description: string
  /** The scope the token must hold for the tool to exist at all; `null` for tools every token gets. */
  scope: OAUTH_SCOPE | null
  inputSchema?: Input
  annotations?: ToolAnnotations
}

/**
 * Registers a tool only if the token holds its scope: a client never even sees the tools it wasn't
 * granted. The scope is a ceiling, not a permission: the handler still checks the user's own roles.
 */
export const registerScopedTool = <Input extends StandardSchemaWithJSON | undefined = undefined>(
  mcpServer: McpServer,
  ctx: McpContext,
  { scope, name, ...config }: ScopedTool<Input>,
  handler: ToolCallback<Input>,
) => {
  if (scope && !ctx.scopes.has(scope)) {
    return
  }
  mcpServer.registerTool(name, config, handler)
}

type SecuredTool<Input extends StandardSchemaWithJSON> = ScopedTool<Input> & {
  inputSchema: Input
  /** The `config.security` of the route the tool mirrors. */
  security: SecurityNode
  /** The organization/department the call acts on, as the route's `body.handler`. */
  target: (args: StandardSchemaWithJSON.InferOutput<Input>) => HandlerTarget
}

type SecuredToolCallback<Input extends StandardSchemaWithJSON> =
  (args: StandardSchemaWithJSON.InferOutput<Input>, extra: ServerContext) => CallToolResult | Promise<CallToolResult>

/**
 * A scoped tool acting on an organization or a department: before the handler runs, the user must
 * satisfy `security` towards `target`, the same check `securityHook` runs on the mirrored route.
 */
export const registerSecuredTool = <Input extends StandardSchemaWithJSON>(
  mcpServer: McpServer,
  ctx: McpContext,
  { security, target, ...tool }: SecuredTool<Input>,
  handler: SecuredToolCallback<Input>,
) => {
  const securedHandler: SecuredToolCallback<Input> = async(args, extra) => {
    if (!await isAuthorized(ctx.user, security, target(args))) {
      return errorResult("Forbidden: you don't have the permissions for this action")
    }
    // as on the routes: a blocked organization and an archived department are read-only
    if (!isReadOperation(tool.name)) {
      if (await isInSuspendedOrganization(target(args))) {
        return errorResult(suspendedOrganizationError)
      }
      if (await isInArchivedDepartment(target(args))) {
        return errorResult(archivedDepartmentError)
      }
    }
    return handler(args, extra)
  }
  // the SDK's callback type is conditional on `Input`: it can't be resolved for a generic one
  registerScopedTool(mcpServer, ctx, tool, securedHandler as ToolCallback<Input>)
}

/** A tool result carrying `data` as JSON, both as text (for every client) and structured. */
export const jsonResult = (data: object): CallToolResult => ({
  content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  structuredContent: data as Record<string, unknown>,
})

/** A failed tool call: the model sees the message and can recover. */
export const errorResult = (message: string): CallToolResult => ({
  content: [{ type: "text", text: message }],
  isError: true,
})

/** A domain action's outcome as a tool result. */
export const actionResult = <T extends object>(result: ActionResult<T>): CallToolResult =>
  result.error ? errorResult(result.error.message) : jsonResult(result.data)
