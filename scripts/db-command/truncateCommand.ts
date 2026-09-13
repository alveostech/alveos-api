import { drizzle } from "$utils/drizzle/instance"
import { sql } from "drizzle-orm"
import { CommandHandler } from "./config"

const truncateCommandHandler: CommandHandler = async() => {
  const tables = await drizzle.execute<{ name: string }>(sql`
    SELECT table_name as "name"
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE';
  `)

  for (const table of tables) {
    await drizzle.execute(sql.raw(`
      TRUNCATE TABLE "${table.name}"
      RESTART IDENTITY CASCADE;
    `))
  }
}

export default truncateCommandHandler
