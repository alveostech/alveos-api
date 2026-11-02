import dropCommandHandler from "./dropCommand"
import truncateCommandHandler from "./truncateCommand"
import migrateCommandHandler from "./migrateCommand"
import seedCommandHandler from "./seedCommand"
import reindexKnowledgeCommandHandler from "./reindexKnowledgeCommand"

export const dbCommands = [
  "migrate",
  "truncate",
  "drop",
  "seed",
  "reset",
  "reseed",
  "reindex-knowledge",
] as const

export type DbCommand = (typeof dbCommands)[number]

export type CommandHandler = () => Promise<void>

const commandHandlers: Record<DbCommand, CommandHandler[]> = {
  migrate: [migrateCommandHandler],
  truncate: [truncateCommandHandler],
  drop: [dropCommandHandler],
  seed: [seedCommandHandler],
  reset: [dropCommandHandler, migrateCommandHandler, seedCommandHandler],
  reseed: [truncateCommandHandler, seedCommandHandler],
  "reindex-knowledge": [reindexKnowledgeCommandHandler],
}

export const getCommandHandlers = (command: DbCommand): CommandHandler[] => commandHandlers[command]
