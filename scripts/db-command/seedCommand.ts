import * as schema from "$schemas"
import { drizzle } from "$utils/drizzle/instance"
import { hashPassword } from "$utils/auth/password"
import { seed } from "drizzle-seed"
import { DEFAULT_SLA_TARGETS } from "$domains/departments/templates"
import { CommandHandler } from "./config"

const seedCommandHandler: CommandHandler = async() => {
  const defaultPasswordHash = await hashPassword("password")

  await seed(drizzle, schema).refine(f => ({
    usersTable: {
      columns: {
        passwordHash: f.valuesFromArray({ values: [defaultPasswordHash] }),
      },
    },
    issueStatusesTable: {
      columns: {
        position: f.int({ minValue: 0, maxValue: 9 }),
      },
    },
    issueTypesTable: {
      columns: {
        // at most one requester type per department (unique index): random values would collide
        hasRequester: f.default({ defaultValue: false }),
        slaTargets: f.default({ defaultValue: DEFAULT_SLA_TARGETS }),
        position: f.int({ minValue: 0, maxValue: 9 }),
      },
    },
  }))
}

export default seedCommandHandler
