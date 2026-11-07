import type Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import type { UserSchema } from "$schemas/UsersTable"
import type { ActionResult } from "$utils/actionResult"
import type { LlmTool } from "$utils/llm"
import type { AssistantActionView } from "../actions/view"
import type { Found } from "./found"

/** Who's asking and what they shared: every tool acts as that person, in that organization. */
export type AssistantToolContext = {
  user: UserSchema
  organizationId: number
  /** The question of a saved conversation being answered: the actions proposed belong to it. */
  exchangeId?: number | null
  /** The files of the conversation, the only ones an action's evidence can point at. */
  fileIds?: number[]
  /** Hears each action Alvy proposes, so the app can show it as it's proposed. */
  onAction: (action: AssistantActionView) => void
  /** Where look-ups leave the knowledge items and issues they showed, to go with the answer. */
  found: Found
}

/** What a tool sends back: data (as JSON) or a refusal the model reads and recovers from. */
export type ToolOutput = { data: unknown, error?: never } | { data?: never, error: string }

export const fromResult = <T>(result: ActionResult<T>): ToolOutput =>
  result.error ? { error: result.error.message } : { data: result.data }

/**
 * A tool for the model, its input described and checked by a zod schema: the descriptions are what
 * the model reads to fill the input, and an input that doesn't match is refused before `run`.
 */
export const defineTool = <Input extends z.ZodObject>({ name, description, input, run }: {
  name: string
  description: string
  input: Input
  run: (input: z.infer<Input>) => Promise<ToolOutput>
}): LlmTool => {
  const { $schema: _schema, ...inputSchema } = z.toJSONSchema(input, { target: "draft-7" })
  return {
    definition: { name, description, input_schema: inputSchema as Anthropic.Tool.InputSchema },
    run: async raw => {
      const parsed = input.safeParse(raw)
      if (!parsed.success) {
        return { content: `Invalid input: ${z.prettifyError(parsed.error)}`, isError: true }
      }
      const output = await run(parsed.data)
      return output.error !== undefined
        ? { content: output.error, isError: true }
        : { content: JSON.stringify(output.data) }
    },
  }
}
