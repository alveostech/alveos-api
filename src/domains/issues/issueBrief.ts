import { CHECKLIST_ITEM_QUERY } from "./checklist"
import { issueFields } from "./fields"
import { ISSUE_WITH } from "./issues"
import service from "$utils/service"

const issuesService = service("issues")

// past this, older messages are left out of the prompt
const MAX_CONVERSATION_LENGTH = 40_000

/**
 * An issue as the language model reads it: a Markdown brief of its properties, fields, checklist and
 * conversation (internal notes marked), plus the rows behind it. `null` when it isn't in the department.
 */
export const issueBrief = async({ departmentId, issueId }: { departmentId: number, issueId: number }) => {
  const [issue] = await issuesService.list({
    where: { id: issueId, departmentId },
    limit: 1,
    with: {
      ...ISSUE_WITH,
      department: { columns: { id: true, name: true, issuePrefix: true, organizationId: true } },
      messages: {
        columns: { body: true, internal: true, creationTimestamp: true },
        with: { author: { columns: { name: true } } },
        orderBy: { creationTimestamp: "asc", id: "asc" },
      },
      checklistItems: { ...CHECKLIST_ITEM_QUERY, orderBy: { creationTimestamp: "asc", id: "asc" } },
    },
  })
  if (!issue) {
    return null
  }
  const fields = await issueFields(issue.id, issue.typeId)

  const messages = issue.messages.map(message => {
    const who = message.author?.name ?? issue.requesterName ?? "Requester"
    const note = message.internal ? " (internal note, not seen by the requester)" : ""
    return `**${who}**${note}, ${message.creationTimestamp.toISOString().slice(0, 16).replace("T", " ")}:\n${message.body}`
  })
  // keep the latest messages when the conversation is too long
  let conversation = messages.join("\n\n")
  while (conversation.length > MAX_CONVERSATION_LENGTH && messages.length > 1) {
    messages.shift()
    conversation = `(earlier messages left out)\n\n${messages.join("\n\n")}`
  }

  const text = [
    `# ${issue.department.issuePrefix}-${issue.number}: ${issue.title}`,
    [
      `- Department: ${issue.department.name}`,
      `- Type: ${issue.type.name}`,
      `- Status: ${issue.status.name} (${issue.status.kind})`,
      `- Priority: ${issue.priority}`,
      `- Assignee: ${issue.assignee?.name ?? "nobody"}`,
      `- Requester: ${issue.requesterName ?? "internal"}`,
      `- Due: ${issue.due ?? "none"}`,
      issue.labels.length > 0 ? `- Labels: ${issue.labels.join(", ")}` : null,
    ].filter(Boolean).join("\n"),
    `## Description\n${issue.description || "(none)"}`,
    fields.length > 0
      ? `## Fields\n${fields.map(field => `- ${field.name}: ${field.value ?? "(empty)"}`).join("\n")}`
      : null,
    issue.checklistItems.length > 0
      ? `## Checklist\n${issue.checklistItems.map(item => `- [${item.doneAt ? "x" : " "}] ${item.text}`).join("\n")}`
      : null,
    `## Conversation\n${conversation || "(no messages yet)"}`,
  ].filter(Boolean).join("\n\n")

  return { issue, fields, text }
}
