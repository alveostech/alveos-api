import { and, eq } from "drizzle-orm"
import type { AssistantActionView } from "./actions/view"
import { assistantExchangesTable } from "$schemas"
import { ASSISTANT_EXCHANGE_STATUS } from "$types/assistant"
import { drizzle } from "$utils/drizzle/instance"

// the answer so far is saved this often, for an app reading the conversation from another API instance
const SAVE_PARTIAL_EVERY_MS = 2000

/** What an answer being written sends, as `askAssistantStream`'s Server-Sent Events. */
export type LiveEvent =
  | { event: "delta", data: { text: string } }
  | { event: "tool", data: { name: string } }
  | { event: "action", data: AssistantActionView }
  | { event: "done", data: unknown }
  | { event: "error", data: { reason: "credits" | "unavailable" | "failed" } }

/** Where an answer being written stands: what's in it so far, for an app that joins midway. */
export type LiveSnapshot = { text: string, tool: string | null, actions: AssistantActionView[] }

type LiveAnswer = LiveSnapshot & {
  userId: number
  listeners: Set<(event: LiveEvent) => void>
  controller: AbortController
  stopped: boolean
  savedAt: number
}

// The answers this API instance is writing, by exchange. They go on whether anyone listens: the person can
// close the page, or reload it and follow again.
const live = new Map<number, LiveAnswer>()

/** Saves the answer so far, only while the question is still being answered: never over the final answer. */
const savePartial = (exchangeId: number, text: string) => {
  void drizzle.update(assistantExchangesTable)
    .set({ answer: text })
    .where(and(eq(assistantExchangesTable.id, exchangeId), eq(assistantExchangesTable.status, ASSISTANT_EXCHANGE_STATUS.ANSWERING)))
    .catch((error: unknown) => console.error(`Saving the partial answer of exchange ${exchangeId} failed`, error))
}

/**
 * An answer about to be written for a saved question: what's written goes to `publish`, its end to `finish`.
 * `signal` stops it, through `stopLiveAnswer`.
 */
export const startLiveAnswer = (exchangeId: number, userId: number) => {
  const answer: LiveAnswer = { userId, text: "", tool: null, actions: [], listeners: new Set(), controller: new AbortController(), stopped: false, savedAt: Date.now() }
  live.set(exchangeId, answer)

  const notify = (event: LiveEvent) => answer.listeners.forEach(listener => listener(event))

  return {
    signal: answer.controller.signal,
    /** Whether it was stopped by the person, rather than failing. */
    get stopped() {
      return answer.stopped
    },
    /** What's been written so far, e.g. to keep it when it's stopped. */
    get snapshot(): LiveSnapshot {
      return { text: answer.text, tool: answer.tool, actions: answer.actions }
    },
    publish: (event: Exclude<LiveEvent, { event: "done" | "error" }>) => {
      if (event.event === "delta") {
        answer.text += event.data.text
        answer.tool = null
        if (Date.now() - answer.savedAt >= SAVE_PARTIAL_EVERY_MS) {
          answer.savedAt = Date.now()
          savePartial(exchangeId, answer.text)
        }
      } else if (event.event === "tool") {
        answer.tool = event.data.name
      } else {
        answer.actions.push(event.data)
      }
      notify(event)
    },
    /** The end, once the answer is saved: listeners hear it, and it's no longer followed. */
    finish: (event: Extract<LiveEvent, { event: "done" | "error" }>) => {
      notify(event)
      live.delete(exchangeId)
    },
    /** Hears what's written from now on, until the end; returns how to stop hearing it. */
    subscribe: (listener: (event: LiveEvent) => void) => {
      answer.listeners.add(listener)
      return () => answer.listeners.delete(listener)
    },
  }
}

/**
 * Joins an answer being written for the person: what it has so far, and its events from now on (until
 * `done` or `error`). `null` when this instance isn't writing it (done, or written by another instance).
 */
export const joinLiveAnswer = (exchangeId: number, userId: number, listener: (event: LiveEvent) => void) => {
  const answer = live.get(exchangeId)
  if (answer?.userId !== userId) {
    return null
  }
  answer.listeners.add(listener)
  return {
    snapshot: { text: answer.text, tool: answer.tool, actions: answer.actions } satisfies LiveSnapshot,
    leave: () => answer.listeners.delete(listener),
  }
}

/** Stops an answer being written for the person, keeping what's written so far; `false` when there's none here. */
export const stopLiveAnswer = (exchangeId: number, userId: number) => {
  const answer = live.get(exchangeId)
  if (answer?.userId !== userId) {
    return false
  }
  answer.stopped = true
  answer.controller.abort()
  return true
}
