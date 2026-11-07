import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import { setTimeout as sleep } from "node:timers/promises"
import client from "$sdk/client"
import { finishExchange, startExchange } from "$domains/assistant/conversations"
import { type LiveEvent, joinLiveAnswer, startLiveAnswer, stopLiveAnswer } from "$domains/assistant/liveAnswers"
import { postgresInstance } from "$utils/drizzle/instance"
import service from "$utils/service"
import { createOrganizationFixture, loginAs } from "./_fixtures"

// The model isn't called: answers are published by hand, as answerLive does while the model writes
void describe("assistant live answers", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetOrganizationId: number }

  const member = () => ({ userId: fixture.member.id, organizationId: fixture.organizationId })

  const asked = async(question: string) => {
    const started = await startExchange(member(), { conversationId: null, question, fileIds: [] })
    assert.ok(started.data, started.error?.message)
    return started.data.exchange.id
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    handler = { targetOrganizationId: fixture.organizationId }
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("is followed midway: what's written so far, then what comes, until the end", async() => {
    const exchangeId = await asked("Who's on call?")
    const live = startLiveAnswer(exchangeId, fixture.member.id)
    live.publish({ event: "tool", data: { name: "search_knowledge" } })
    live.publish({ event: "delta", data: { text: "Marco " } })

    const heard: LiveEvent[] = []
    const joined = joinLiveAnswer(exchangeId, fixture.member.id, event => heard.push(event))
    assert.deepStrictEqual(joined?.snapshot, { text: "Marco ", tool: null, actions: [] })
    // only its owner joins it
    assert.strictEqual(joinLiveAnswer(exchangeId, fixture.admin.id, () => {}), null)

    live.publish({ event: "delta", data: { text: "is." } })
    live.finish({ event: "done", data: { answer: "Marco is." } })
    assert.deepStrictEqual(heard.map(({ event }) => event), ["delta", "done"])
    // over once done
    assert.strictEqual(joinLiveAnswer(exchangeId, fixture.member.id, () => {}), null)
  })

  void it("is stopped only by its owner, keeping what was written", () => {
    const live = startLiveAnswer(-1, fixture.member.id)
    live.publish({ event: "delta", data: { text: "Half" } })
    assert.strictEqual(stopLiveAnswer(-1, fixture.admin.id), false)
    assert.strictEqual(stopLiveAnswer(-1, fixture.member.id), true)
    assert.ok(live.signal.aborted)
    assert.ok(live.stopped)
    assert.strictEqual(live.snapshot.text, "Half")
    live.finish({ event: "done", data: null })
  })

  void it("saves what's written every couple of seconds, never over the final answer", async() => {
    const exchangeId = await asked("Summarize the week")
    const live = startLiveAnswer(exchangeId, fixture.member.id)
    await sleep(2100)
    live.publish({ event: "delta", data: { text: "So far" } })
    await sleep(200)
    assert.strictEqual((await service("assistantExchanges").getOrFail(exchangeId)).answer, "So far")

    await finishExchange(exchangeId, { answer: "Final", links: [], sources: [] })
    await sleep(2100)
    live.publish({ event: "delta", data: { text: " and more" } })
    await sleep(200)
    assert.strictEqual((await service("assistantExchanges").getOrFail(exchangeId)).answer, "Final")
    live.finish({ event: "done", data: null })
  })

  void it("can't be followed or stopped once answered, nor by someone else", async() => {
    const exchangeId = await asked("Anything new?")
    await finishExchange(exchangeId, { answer: "No", links: [], sources: [] })

    await loginAs(fixture.member.email)
    assert.strictEqual((await client.assistant.streamAssistantExchange({ handler, exchangeId })).status, 409)
    assert.strictEqual((await client.assistant.stopAssistantExchange({ handler, exchangeId })).status, 409)

    await loginAs(fixture.admin.email)
    assert.strictEqual((await client.assistant.streamAssistantExchange({ handler, exchangeId })).status, 404)
    assert.strictEqual((await client.assistant.stopAssistantExchange({ handler, exchangeId })).status, 404)
  })
})
