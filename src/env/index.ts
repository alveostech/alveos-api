import "dotenv/config"
import z from "zod"

export const envSchema = z.object({
  POSTGRES_HOST: z.string(),
  POSTGRES_PORT: z.coerce.number(),
  POSTGRES_USER: z.string(),
  POSTGRES_PASSWORD: z.string(),
  POSTGRES_DB: z.string(),
  PORT: z.coerce.number().default(8000),
})

export type Env = z.infer<typeof envSchema>

export default envSchema.parse(process.env)
