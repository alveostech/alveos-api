CREATE TYPE "AI_PROMPT_KEY" AS ENUM('ASSISTANT', 'REPLY_DRAFT', 'ISSUE_ARTICLE_DRAFT', 'DOCUMENT_ARTICLE_DRAFT', 'SOURCE_REVIEW', 'TRANSCRIPTION_SPEAKERS', 'ORGANIZATION_CREATION', 'PROJECT_CREATION', 'ISSUE_FROM_FILE', 'CREATION_SUMMARY');--> statement-breakpoint
ALTER TYPE "AI_USAGE_OPERATION" ADD VALUE 'PROMPT_PREVIEW';--> statement-breakpoint
ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'AI_PROMPT_DRAFT_SAVED';--> statement-breakpoint
ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'AI_PROMPT_ACTIVATED';--> statement-breakpoint
ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'AI_PROMPT_RESET';--> statement-breakpoint
CREATE TABLE "AiPromptVersions" (
	"id" serial PRIMARY KEY,
	"promptKey" "AI_PROMPT_KEY" NOT NULL,
	"organizationId" integer,
	"content" text NOT NULL,
	"authorId" integer,
	"basedOnVersionId" integer,
	"active" boolean DEFAULT false NOT NULL,
	"activatedAt" timestamp with time zone,
	"previewedAt" timestamp with time zone,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "AiPromptVersions_promptKey_organizationId_creationTimestamp_index" ON "AiPromptVersions" ("promptKey","organizationId","creationTimestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "AiPromptVersions_active_unique" ON "AiPromptVersions" ("promptKey",coalesce("organizationId", 0)) WHERE "active";--> statement-breakpoint
ALTER TABLE "AiPromptVersions" ADD CONSTRAINT "AiPromptVersions_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "AiPromptVersions" ADD CONSTRAINT "AiPromptVersions_authorId_Users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "AiPromptVersions" ADD CONSTRAINT "AiPromptVersions_basedOnVersionId_AiPromptVersions_id_fkey" FOREIGN KEY ("basedOnVersionId") REFERENCES "AiPromptVersions"("id") ON DELETE SET NULL;