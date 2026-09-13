import { drizzle } from "$utils/drizzle/instance"
import { sql } from "drizzle-orm"
import { CommandHandler } from "./config"

const dropCommandHandler: CommandHandler = async() => {
  await drizzle.execute(sql`
    DROP SCHEMA IF EXISTS public CASCADE;
    DROP SCHEMA IF EXISTS drizzle CASCADE;
    CREATE SCHEMA public;
  `)
}

export default dropCommandHandler
