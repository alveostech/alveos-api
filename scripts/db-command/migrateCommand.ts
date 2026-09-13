import { drizzle } from "$utils/drizzle/instance"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import { CommandHandler } from "./config"

const migrateCommandHandler: CommandHandler = async() => {
  await migrate(drizzle, {
    migrationsFolder: "./migrations",
  })
}

export default migrateCommandHandler
