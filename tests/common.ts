import { describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"

void describe("common", () => {
  void it("schema:200", async() => {
    const { status } = await client.common.schema()
    assert.strictEqual(status, 200)
  })

  void it("docs:200", async() => {
    const { status } = await client.common.docs()
    assert.strictEqual(status, 200)
  })

  void it("health:200", async() => {
    const { status } = await client.common.health()
    assert.strictEqual(status, 200)
  })
})
