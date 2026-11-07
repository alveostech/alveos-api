import dropCommandHandler from "./dropCommand"
import truncateCommandHandler from "./truncateCommand"
import migrateCommandHandler from "./migrateCommand"
import seedCommandHandler from "./seedCommand"
import reindexKnowledgeCommandHandler from "./reindexKnowledgeCommand"
import { grantStaffCommandHandler, revokeStaffCommandHandler } from "./staffCommand"

export const dbCommands = [
  "migrate",
  "truncate",
  "drop",
  "seed",
  "reset",
  "reseed",
  "reindex-knowledge",
  "staff:grant",
  "staff:revoke",
] as const

export type DbCommand = (typeof dbCommands)[number]

/** `args`: what follows the command on the command line (e.g. `staff:grant ada@example.com`); most commands take none. */
export type CommandHandler = (args: string[]) => Promise<void>

const commandHandlers: Record<DbCommand, CommandHandler[]> = {
  migrate: [migrateCommandHandler],
  truncate: [truncateCommandHandler],
  drop: [dropCommandHandler],
  seed: [seedCommandHandler],
  reset: [dropCommandHandler, migrateCommandHandler, seedCommandHandler],
  reseed: [truncateCommandHandler, seedCommandHandler],
  "reindex-knowledge": [reindexKnowledgeCommandHandler],
  "staff:grant": [grantStaffCommandHandler],
  "staff:revoke": [revokeStaffCommandHandler],
}

export const getCommandHandlers = (command: DbCommand): CommandHandler[] => commandHandlers[command]
