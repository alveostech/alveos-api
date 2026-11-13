import { AsyncLocalStorage } from "node:async_hooks"
import { ISSUE_ORIGIN } from "$types/issues"

const originStorage = new AsyncLocalStorage<ISSUE_ORIGIN>()

/**
 * Runs `fn` as changes made from `origin` (Alvy, the MCP server, ...): every activity-log line and
 * message written inside it (by `recordEvents`, `postIssueMessage`) carries it, so the issue shows
 * which changes weren't made by hand. Like `withIssueSource`, it reaches the domain functions `fn`
 * calls without passing it down.
 */
export const withIssueOrigin = <T>(origin: ISSUE_ORIGIN, fn: () => Promise<T>) => originStorage.run(origin, fn)

/** Where the change being made comes from: the app, unless it runs inside `withIssueOrigin`. */
export const currentIssueOrigin = () => originStorage.getStore() ?? ISSUE_ORIGIN.UI
