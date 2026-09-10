import "dotenv/config"
import z from "zod"

export const envSchema = z.object({
  POSTGRES_HOST: z.string(),
  POSTGRES_PORT: z.coerce.number(),
  POSTGRES_USER: z.string(),
  POSTGRES_PASSWORD: z.string(),
  POSTGRES_DB: z.string(),
  PORT: z.coerce.number().default(8000),
  ENVIRONMENT: z.enum(["local", "production"]).default("local"),
  SESSION_SECRET: z.string(),
  SESSION_MAX_AGE_DAYS: z.coerce.number().default(7),
  AUTH_PASSWORD_PEPPER: z.string(),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
})

export type Env = z.infer<typeof envSchema>

export default envSchema.parse(process.env)
