import "dotenv/config"
import z from "zod"

export const envSchema = z.object({
  POSTGRES_HOST: z.string(),
  POSTGRES_PORT: z.coerce.number(),
  POSTGRES_USER: z.string(),
  POSTGRES_PASSWORD: z.string(),
  POSTGRES_DB: z.string(),
  PORT: z.coerce.number().default(8000),
  // no default: "local" registers the dev-only routes (e.g. log in as anyone), so it must never be implied
  ENVIRONMENT: z.enum(["local", "production"]),
  SESSION_SECRET: z.string(),
  SESSION_MAX_AGE_DAYS: z.coerce.number().default(7),
  AUTH_PASSWORD_PEPPER: z.string(),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  // login and invite-link attempts per IP per 15 minutes; raise it locally, where the tests log in a lot
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  // Local MinIO only; unset on AWS, where the SDK resolves endpoint and credentials (IAM role) itself
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().default("eu-north-1"),
  // Credentials for the local MinIO, used only together with S3_ENDPOINT
  MINIO_ROOT_USER: z.string().optional(),
  MINIO_ROOT_PASSWORD: z.string().optional(),
  KNOWLEDGE_BUCKET_NAME: z.string().default("knowledge-documents"),
  ISSUE_ATTACHMENTS_BUCKET_NAME: z.string().default("issue-attachments"),
  ASSISTANT_FILES_BUCKET_NAME: z.string().default("assistant-files"),
  // Emails: links in them point to the frontend at APP_BASE_URL
  APP_BASE_URL: z.url(),
  // Public URL of this API: the OIDC issuer and the MCP resource are built on it
  API_BASE_URL: z.url(),
  // RS256 private key (PEM) signing the OIDC/MCP access tokens; escaped "\n"s are accepted for one-line values
  OIDC_PRIVATE_KEY: z.string().transform(value => value.replace(/\\n/g, "\n")),
  // Comma-separated keys signing the OIDC provider's cookies; the first one signs, all of them verify
  OIDC_COOKIE_KEYS: z.string().transform(value => value.split(",").map(key => key.trim()).filter(Boolean)).pipe(z.array(z.string()).min(1)),
  EMAIL_FROM: z.string(),
  // SES region on AWS (credentials from the IAM role); locally emails go to MailHog instead
  AWS_REGION: z.string().default("eu-north-1"),
  MAILHOG_HOST: z.string().default("127.0.0.1"),
  MAILHOG_SMTP_PORT: z.coerce.number().default(1025),
  // MailHog's inbox and API (the tests read the emails sent through it)
  MAILHOG_UI_PORT: z.coerce.number().default(8025),
  // Scheduled jobs (pg-boss, in its own Postgres schema): their cron times and "today" follow this zone
  JOBS_TIMEZONE: z.string().default("Europe/Rome"),
  // Knowledge embeddings: "bedrock" calls Amazon Bedrock in AWS_REGION (IAM role); "fake" makes deterministic
  // vectors with no AWS, for local development and tests. No default, so production can't silently get fake ones
  EMBEDDING_PROVIDER: z.enum(["bedrock", "fake"]),
  // Language model (source review, assistant, reply and article drafts): "anthropic" calls the Claude Messages API at
  // ANTHROPIC_BASE_URL — locally the `pnpm claude-proxy` script, which answers through the Claude Code CLI; "none" turns
  // those features off (they answer 503). No default, like EMBEDDING_PROVIDER
  LLM_PROVIDER: z.enum(["anthropic", "none"]),
  LLM_MODEL: z.string().default("claude-sonnet-5"),
  // unset: the SDK's default (the Claude API)
  ANTHROPIC_BASE_URL: z.url().optional(),
  // not needed by the local proxy
  ANTHROPIC_API_KEY: z.string().optional(),
  // Audio and video transcription: "aws" calls Amazon Transcribe in AWS_REGION; "mock" makes placeholder lines with
  // no AWS, for local development and tests. No default, like EMBEDDING_PROVIDER
  TRANSCRIBER: z.enum(["aws", "mock"]),
  // A real S3 bucket in AWS_REGION, also when files live in the local MinIO (which Transcribe can't read): it holds
  // the copies Transcribe reads (staged from MinIO, or a .mov's extracted audio) and its output, each deleted after its job
  TRANSCRIPTION_BUCKET_NAME: z.string().optional(),
}).refine(env => env.TRANSCRIBER !== "aws" || env.TRANSCRIPTION_BUCKET_NAME, {
  message: "TRANSCRIPTION_BUCKET_NAME is required with TRANSCRIBER=aws",
  path: ["TRANSCRIPTION_BUCKET_NAME"],
})

export type Env = z.infer<typeof envSchema>

export default envSchema.parse(process.env)
