import { AsyncLocalStorage } from "node:async_hooks"

const sourceStorage = new AsyncLocalStorage<number>()

/**
 * Runs `fn` as the applying of a source's review: every activity-log line and message written inside
 * it (by `recordEvents`, `postIssueMessage`) carries the source, so the issue shows where it came from.
 * Like `transaction`, it reaches the domain functions `fn` calls without passing it down.
 */
export const withIssueSource = <T>(sourceId: number, fn: () => Promise<T>) => sourceStorage.run(sourceId, fn)

/** The source being applied, `null` for a change made by hand. */
export const currentIssueSourceId = () => sourceStorage.getStore() ?? null
