import * as schema from "$schemas"
import { drizzle } from "$utils/drizzle/instance"
import { hashPassword } from "$utils/auth/password"
import { seed } from "drizzle-seed"
import { CommandHandler } from "./config"

const seedCommandHandler: CommandHandler = async() => {
  const defaultPasswordHash = await hashPassword("password")

  await seed(drizzle, schema).refine(f => ({
    usersTable: {
      columns: {
        passwordHash: f.valuesFromArray({ values: [defaultPasswordHash] }),
      },
    },
  }))
}

export default seedCommandHandler
