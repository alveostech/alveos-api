import "dotenv/config"
import z from "zod"

export const dbSchema = z.object({
  POSTGRES_HOST: z.string(),
  POSTGRES_PORT: z.coerce.number(),
  POSTGRES_USER: z.string(),
  POSTGRES_PASSWORD: z.string(),
  POSTGRES_DB: z.string(),
})

export type DbEnv = z.infer<typeof dbSchema>

export default dbSchema.parse(process.env)
