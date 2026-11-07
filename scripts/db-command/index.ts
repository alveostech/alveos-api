import env from "$env"
import { postgresInstance } from "$utils/drizzle/instance"
import { Command } from "commander"
import { createInterface } from "node:readline/promises"
import { exit } from "node:process"
import { dbCommands, DbCommand, getCommandHandlers } from "./config"

const askForConfirmation = async(command: DbCommand): Promise<void> => {
  if (env.ENVIRONMENT === "local") {
    return
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(
    `Are you sure you want to run "${command}" against the "${env.ENVIRONMENT}" database? (y/N) `,
  )
  rl.close()

  if (answer.trim().toLowerCase() !== "y") {
    console.log("Operation cancelled.")
    exit(0)
  }
}

const program = new Command()

program.argument("<command>", `Command (${dbCommands.join(", ")})`)
program.argument("[args...]", "The command's arguments, if it takes any")

program.action(async(commandArg: string, args: string[]) => {
  if (!dbCommands.includes(commandArg as DbCommand)) {
    console.error(`Unknown command "${commandArg}". Valid commands: ${dbCommands.join(", ")}`)
    exit(1)
  }
  const command = commandArg as DbCommand

  await askForConfirmation(command)

  for (const commandHandler of getCommandHandlers(command)) {
    await commandHandler(args)
  }

  await postgresInstance.end()
  exit(0)
})

program.parseAsync(process.argv).catch((err: unknown) => {
  console.error(err)
  exit(1)
})
