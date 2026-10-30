import { after, before, describe, it } from "node:test"
import assert from "node:assert"
import client from "$sdk/client"
import { postgresInstance } from "$utils/drizzle/instance"
import { createOrganizationFixture, loginAs } from "./_fixtures"

void describe("custom fields", () => {
  let fixture: Awaited<ReturnType<typeof createOrganizationFixture>>
  let handler: { targetDepartmentId: number }
  let typeId: number

  let nameCount = 0
  const uniqueName = (label: string) => `${label} ${++nameCount}`

  const createField = async(kind: "TEXT" | "SINGLE_SELECT" | "MULTI_SELECT" | "DATE", label = "Field") => {
    const { status, data } = await client.customFields.createCustomField({ handler, name: uniqueName(label), kind })
    assert.strictEqual(status, 200)
    return data
  }

  const addOption = async(fieldId: number, name: string) => {
    const { status, data } = await client.customFields.createCustomFieldOption({ handler, fieldId, name })
    assert.strictEqual(status, 200)
    const option = data.options.find(current => current.name === name)
    assert.ok(option)
    return option
  }

  const useFields = async(fields: { fieldId: number, required: boolean }[]) => {
    const { status } = await client.issueTypes.setIssueTypeFields({ handler, typeId, fields })
    assert.strictEqual(status, 200)
  }

  const createIssue = async(title: string, fields?: { fieldId: number, value?: string | null, optionIds?: number[] }[]) =>
    client.issues.createIssue({ handler, title, typeId, priority: "MEDIUM", fields })

  const titlesFiltered = async(filter: { field: string, operator: "IS_ANY_OF" | "IS_NONE_OF" | "CONTAINS" | "BEFORE", values: string[] }) => {
    const { status, data } = await client.issues.listDepartmentIssues({ handler, nItems: 100, filters: [filter] })
    assert.strictEqual(status, 200)
    return data.items.map(item => item.title).sort()
  }

  before(async() => {
    fixture = await createOrganizationFixture()
    await loginAs(fixture.admin.email)
    const { data: department } = await client.departments.createDepartment({
      handler: { targetOrganizationId: fixture.organizationId },
      name: "Custom fields desk",
      template: "SUPPORT",
    })
    handler = { targetDepartmentId: department.id }
    await client.organizations.setOrganizationUserDepartments({
      handler: { targetOrganizationId: fixture.organizationId },
      userId: fixture.member.id,
      departments: [{ departmentId: department.id, role: "MEMBER" }],
    })
    typeId = (await client.issueTypes.listIssueTypes({ handler })).data.find(type => !type.hasRequester)?.id ?? 0
  })

  after(async() => {
    await fixture.cleanup()
    await postgresInstance.end()
  })

  void it("createCustomField:409 a name already used in the department", async() => {
    const field = await createField("TEXT")
    const { status } = await client.customFields.createCustomField({ handler, name: field.name, kind: "DATE" })
    assert.strictEqual(status, 409)
  })

  void it("createCustomField:403 for a member who isn't an admin", async() => {
    await loginAs(fixture.member.email)
    const { status } = await client.customFields.createCustomField({ handler, name: "Not mine", kind: "TEXT" })
    assert.strictEqual(status, 403)
    await loginAs(fixture.admin.email)
  })

  void it("updateCustomField:200 renames, archives and restores", async() => {
    const field = await createField("TEXT")
    const renamed = await client.customFields.updateCustomField({ handler, fieldId: field.id, name: uniqueName("Renamed") })
    assert.strictEqual(renamed.status, 200)
    const archived = await client.customFields.updateCustomField({ handler, fieldId: field.id, archived: true })
    assert.ok(archived.data.archivedAt)
    const restored = await client.customFields.updateCustomField({ handler, fieldId: field.id, archived: false })
    assert.strictEqual(restored.data.archivedAt, null)
  })

  void it("createCustomFieldOption:400 on a field that isn't a select", async() => {
    const field = await createField("TEXT")
    const { status } = await client.customFields.createCustomFieldOption({ handler, fieldId: field.id, name: "Nope" })
    assert.strictEqual(status, 400)
  })

  void it("moveCustomFieldOption:200 reorders the active options, archived ones last", async() => {
    const field = await createField("SINGLE_SELECT")
    const one = await addOption(field.id, "One")
    const two = await addOption(field.id, "Two")
    const three = await addOption(field.id, "Three")
    await client.customFields.updateCustomFieldOption({ handler, fieldId: field.id, optionId: two.id, archived: true })

    const { status, data } = await client.customFields.moveCustomFieldOption({ handler, fieldId: field.id, optionId: three.id, position: 0 })
    assert.strictEqual(status, 200)
    assert.deepStrictEqual(data.options.map(option => option.id), [three.id, one.id, two.id])
  })

  void it("setIssueTypeFields:200 sets order and required; listIssueTypes shows them", async() => {
    const first = await createField("TEXT")
    const second = await createField("DATE")
    await useFields([{ fieldId: second.id, required: true }, { fieldId: first.id, required: false }])

    const { data: types } = await client.issueTypes.listIssueTypes({ handler })
    assert.deepStrictEqual(types.find(type => type.id === typeId)?.fields, [
      { fieldId: second.id, required: true },
      { fieldId: first.id, required: false },
    ])
    await useFields([])
  })

  void it("setIssueTypeFields:400 an archived field, or one listed twice", async() => {
    const field = await createField("TEXT")
    const twice = await client.issueTypes.setIssueTypeFields({
      handler,
      typeId,
      fields: [{ fieldId: field.id, required: false }, { fieldId: field.id, required: true }],
    })
    assert.strictEqual(twice.status, 400)

    await client.customFields.updateCustomField({ handler, fieldId: field.id, archived: true })
    const archived = await client.issueTypes.setIssueTypeFields({ handler, typeId, fields: [{ fieldId: field.id, required: false }] })
    assert.strictEqual(archived.status, 400)
  })

  void it("createIssue:400 a required field left empty, a value of the wrong kind, or a field the type doesn't use", async() => {
    const required = await createField("TEXT")
    const date = await createField("DATE")
    const unused = await createField("TEXT")
    await useFields([{ fieldId: required.id, required: true }, { fieldId: date.id, required: false }])

    assert.strictEqual((await createIssue("No value")).status, 400)
    assert.strictEqual((await createIssue("Blank", [{ fieldId: required.id, value: "   " }])).status, 400)
    assert.strictEqual((await createIssue("Bad date", [{ fieldId: required.id, value: "x" }, { fieldId: date.id, value: "soon" }])).status, 400)
    assert.strictEqual((await createIssue("Unused", [{ fieldId: required.id, value: "x" }, { fieldId: unused.id, value: "y" }])).status, 400)
    await useFields([])
  })

  void it("createIssue:200 saves values; getIssue shows them in the type's order", async() => {
    const serial = await createField("TEXT", "Serial")
    const model = await createField("SINGLE_SELECT", "Model")
    const parts = await createField("MULTI_SELECT", "Parts")
    const installed = await createField("DATE", "Installed")
    const x200 = await addOption(model.id, "X200")
    const pump = await addOption(parts.id, "Pump")
    const boiler = await addOption(parts.id, "Boiler")
    await useFields([
      { fieldId: model.id, required: true },
      { fieldId: serial.id, required: false },
      { fieldId: parts.id, required: false },
      { fieldId: installed.id, required: false },
    ])

    const { status, data: issue } = await createIssue("Saved values", [
      { fieldId: serial.id, value: "  SN-1  " },
      { fieldId: model.id, optionIds: [x200.id] },
      { fieldId: parts.id, optionIds: [pump.id, boiler.id] },
      { fieldId: installed.id, value: "2026-01-15" },
    ])
    assert.strictEqual(status, 200)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    assert.deepStrictEqual(detail.fields.map(field => field.id), [model.id, serial.id, parts.id, installed.id])
    assert.deepStrictEqual(detail.fields.map(({ value, optionIds }) => ({ value, optionIds: optionIds.length })), [
      { value: null, optionIds: 1 },
      { value: "SN-1", optionIds: 0 },
      { value: null, optionIds: 2 },
      { value: "2026-01-15", optionIds: 0 },
    ])

    const { data: fields } = await client.customFields.listCustomFields({ handler })
    assert.strictEqual(fields.find(field => field.id === parts.id)?.issueCount, 1, "two picks, one issue")
    assert.strictEqual(fields.find(field => field.id === model.id)?.options[0]?.issueCount, 1)
    await useFields([])
  })

  void it("setIssueFieldValue:200 changes and clears a value, logged once per change", async() => {
    const field = await createField("TEXT")
    await useFields([{ fieldId: field.id, required: false }])
    const { data: issue } = await createIssue("Edited value")
    const change = (value: string | null) =>
      client.issues.setIssueFieldValue({ handler: { targetIssueId: issue.id }, issueId: issue.id, fieldId: field.id, value })

    const set = await change("First")
    assert.strictEqual(set.status, 200)
    assert.strictEqual(set.data.value, "First")
    await change("First")
    await change(null)

    const { data: detail } = await client.issues.getIssue({ handler, issueId: issue.id })
    const logged = detail.events.filter(event => event.kind === "FIELD_VALUE_CHANGED")
    assert.deepStrictEqual(logged.map(event => event.payload.to as string | null), ["First", null])
    assert.ok(detail.refs.fields.some(current => current.id === field.id))
    await useFields([])
  })

  void it("setIssueFieldValue:400 clearing a required field, or one the type doesn't use", async() => {
    const required = await createField("TEXT")
    const unused = await createField("TEXT")
    await useFields([{ fieldId: required.id, required: true }])
    const { data: issue } = await createIssue("Required stays", [{ fieldId: required.id, value: "Here" }])

    const cleared = await client.issues.setIssueFieldValue({ handler, issueId: issue.id, fieldId: required.id, value: null })
    assert.strictEqual(cleared.status, 400)
    const other = await client.issues.setIssueFieldValue({ handler, issueId: issue.id, fieldId: unused.id, value: "x" })
    assert.strictEqual(other.status, 400)
    await useFields([])
  })

  void it("setIssueFieldValue:400 an archived option, unless the issue already has it", async() => {
    const field = await createField("MULTI_SELECT")
    const kept = await addOption(field.id, "Kept")
    const other = await addOption(field.id, "Other")
    await useFields([{ fieldId: field.id, required: false }])
    const { data: issue } = await createIssue("Archived option", [{ fieldId: field.id, optionIds: [kept.id] }])

    await client.customFields.updateCustomFieldOption({ handler, fieldId: field.id, optionId: kept.id, archived: true })
    await client.customFields.updateCustomFieldOption({ handler, fieldId: field.id, optionId: other.id, archived: true })

    const stays = await client.issues.setIssueFieldValue({ handler, issueId: issue.id, fieldId: field.id, optionIds: [kept.id] })
    assert.strictEqual(stays.status, 200)
    const refused = await client.issues.setIssueFieldValue({ handler, issueId: issue.id, fieldId: field.id, optionIds: [kept.id, other.id] })
    assert.strictEqual(refused.status, 400)
    await useFields([])
  })

  void it("deleteCustomField:409 and deleteCustomFieldOption:409 once in use", async() => {
    const field = await createField("SINGLE_SELECT")
    const option = await addOption(field.id, "Used")
    const free = await addOption(field.id, "Free")
    await useFields([{ fieldId: field.id, required: false }])
    await createIssue("In use", [{ fieldId: field.id, optionIds: [option.id] }])

    assert.strictEqual((await client.customFields.deleteCustomField({ handler, fieldId: field.id })).status, 409)
    assert.strictEqual((await client.customFields.deleteCustomFieldOption({ handler, fieldId: field.id, optionId: option.id })).status, 409)
    assert.strictEqual((await client.customFields.deleteCustomFieldOption({ handler, fieldId: field.id, optionId: free.id })).status, 200)
    await useFields([])
  })

  void it("deleteCustomField:200 a field never filled in", async() => {
    const field = await createField("TEXT")
    assert.strictEqual((await client.customFields.deleteCustomField({ handler, fieldId: field.id })).status, 200)
    const { data } = await client.customFields.listCustomFields({ handler })
    assert.ok(!data.some(current => current.id === field.id))
  })

  void it("listDepartmentIssues:200 filters by custom fields of each kind", async() => {
    const text = await createField("TEXT")
    const date = await createField("DATE")
    const select = await createField("SINGLE_SELECT")
    const red = await addOption(select.id, "Red")
    const blue = await addOption(select.id, "Blue")
    await useFields([text, date, select].map(field => ({ fieldId: field.id, required: false })))

    await createIssue("Filter red", [{ fieldId: text.id, value: "Alpha one" }, { fieldId: date.id, value: "2026-01-01" }, { fieldId: select.id, optionIds: [red.id] }])
    await createIssue("Filter blue", [{ fieldId: text.id, value: "Beta" }, { fieldId: date.id, value: "2026-06-01" }, { fieldId: select.id, optionIds: [blue.id] }])

    assert.deepStrictEqual(await titlesFiltered({ field: `custom:${select.id}`, operator: "IS_ANY_OF", values: [String(red.id)] }), ["Filter red"])
    assert.deepStrictEqual(await titlesFiltered({ field: `custom:${text.id}`, operator: "CONTAINS", values: ["alpha"] }), ["Filter red"])
    assert.deepStrictEqual(await titlesFiltered({ field: `custom:${date.id}`, operator: "BEFORE", values: ["2026-03-01"] }), ["Filter red"])
    const others = await titlesFiltered({ field: `custom:${select.id}`, operator: "IS_NONE_OF", values: [String(red.id)] })
    assert.ok(others.includes("Filter blue") && !others.includes("Filter red"))
    await useFields([])
  })

  void it("listDepartmentIssues:400 a custom field of another department", async() => {
    const { status } = await client.issues.listDepartmentIssues({
      handler,
      filters: [{ field: "custom:999999", operator: "IS_ANY_OF", values: ["1"] }],
    })
    assert.strictEqual(status, 400)
  })
})
