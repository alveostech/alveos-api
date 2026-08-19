import db from "$env/db"
import type { Config } from "drizzle-kit"

export default {
  schema: "./src/schemas/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    host: db.POSTGRES_HOST,
    port: db.POSTGRES_PORT,
    user: db.POSTGRES_USER,
    password: db.POSTGRES_PASSWORD,
    database: db.POSTGRES_DB,
    ssl: false,
  },
} satisfies Config
