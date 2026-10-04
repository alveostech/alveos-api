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
  // Local MinIO only; unset on AWS, where the SDK resolves endpoint and credentials (IAM role) itself
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().default("eu-central-1"),
  // Credentials for the local MinIO, used only together with S3_ENDPOINT
  MINIO_ROOT_USER: z.string().optional(),
  MINIO_ROOT_PASSWORD: z.string().optional(),
  KNOWLEDGE_BUCKET_NAME: z.string().default("knowledge-documents"),
})

export type Env = z.infer<typeof envSchema>

export default envSchema.parse(process.env)
