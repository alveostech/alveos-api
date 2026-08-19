import { Logger } from "drizzle-orm"
import { AsyncLocalStorage } from "node:async_hooks"

type OnQueryFn = (query: string, params: unknown[]) => void

const defaultQueryFn: OnQueryFn = (query, params) => {
  console.log(query, params)
}

const loggingStorage = new AsyncLocalStorage<boolean>()

/** Logger that only prints when the current async flow has logging enabled. */
export class CustomLogger implements Logger {
  onQuery: OnQueryFn

  constructor(options?: { onQuery?: OnQueryFn }) {
    this.onQuery = options?.onQuery || defaultQueryFn
  }

  logQuery(query: string, params: unknown[]): void {
    if (loggingStorage.getStore() !== true) {
      return
    }

    this.onQuery(query, params)
  }
}

/**
 * Print Drizzle query logs for everything happening inside `fn`. Outside the
 * scope, queries are silent again.
 *
 * Nesting is a no-op: re-entering an already-logging scope keeps logging on.
 */
export const withLogging = <T>(fn: () => Promise<T>): Promise<T> => {
  if (loggingStorage.getStore() === true) {
    return fn()
  }
  return loggingStorage.run(true, fn)
}

/**
 * Turn query logging on or off for the rest of the current async flow.
 *
 * Affects only the call chain that invoked it: parallel async flows (e.g.
 * other HTTP requests) are not impacted. An enclosing {@link withLogging}
 * scope unwinds back to its own state when it ends.
 */
export const setDrizzleLogging = (enabled: boolean): void => {
  loggingStorage.enterWith(enabled)
}

/** Whether query logging is currently enabled in this async flow. */
export const isLoggingEnabled = (): boolean => loggingStorage.getStore() === true
