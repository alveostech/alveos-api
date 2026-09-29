import { describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"

void describe("users", () => {
  void it("getUser:200", async() => {
    const { status } = await client.users.getUser({ id: 1 })
    assert.strictEqual(status, 200)
  })

  void it("getUser:404", async() => {
    const { status } = await client.users.getUser({ id: -1 })
    assert.strictEqual(status, 404)
  })

  void it("listUsers:200", async() => {
    const { status } = await client.users.listUsers({})
    assert.strictEqual(status, 200)
  })
})
