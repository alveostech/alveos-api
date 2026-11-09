CREATE TYPE "CREATION_DRAFT_KIND" AS ENUM('ORGANIZATION', 'PROJECT');--> statement-breakpoint
CREATE TYPE "CREATION_DRAFT_STATUS" AS ENUM('OPEN', 'CONFIRMED');--> statement-breakpoint
ALTER TYPE "AI_USAGE_OPERATION" ADD VALUE 'CREATION_DRAFT';--> statement-breakpoint
ALTER TYPE "TRANSCRIPTION_SOURCE" ADD VALUE 'CREATION_DRAFT_FILE';--> statement-breakpoint
CREATE TABLE "CreationDrafts" (
	"id" serial PRIMARY KEY,
	"kind" "CREATION_DRAFT_KIND" NOT NULL,
	"creatorId" integer NOT NULL,
	"organizationId" integer,
	"departmentId" integer,
	"status" "CREATION_DRAFT_STATUS" DEFAULT 'OPEN'::"CREATION_DRAFT_STATUS" NOT NULL,
	"messages" jsonb DEFAULT '[]' NOT NULL,
	"proposal" jsonb,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"updateTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CreationDraftFiles" (
	"id" serial PRIMARY KEY,
	"draftId" integer NOT NULL,
	"s3Key" varchar(1024) NOT NULL,
	"fileName" varchar(255) NOT NULL,
	"mimeType" varchar(255) NOT NULL,
	"size" bigint NOT NULL,
	"status" "ASSISTANT_FILE_STATUS" DEFAULT 'PENDING'::"ASSISTANT_FILE_STATUS" NOT NULL,
	"durationSeconds" integer,
	"transcriptionId" integer,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AiUsage" ADD COLUMN "creationDraftId" integer;--> statement-breakpoint
ALTER TABLE "Transcriptions" ADD COLUMN "creationDraftId" integer;--> statement-breakpoint
ALTER TABLE "AiUsage" ALTER COLUMN "organizationId" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "Transcriptions" ALTER COLUMN "organizationId" DROP NOT NULL;--> statement-breakpoint
CREATE INDEX "CreationDrafts_creatorId_status_index" ON "CreationDrafts" ("creatorId","status");--> statement-breakpoint
CREATE INDEX "CreationDraftFiles_draftId_index" ON "CreationDraftFiles" ("draftId");--> statement-breakpoint
ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_creationDraftId_CreationDrafts_id_fkey" FOREIGN KEY ("creationDraftId") REFERENCES "CreationDrafts"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "Transcriptions" ADD CONSTRAINT "Transcriptions_creationDraftId_CreationDrafts_id_fkey" FOREIGN KEY ("creationDraftId") REFERENCES "CreationDrafts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CreationDrafts" ADD CONSTRAINT "CreationDrafts_creatorId_Users_id_fkey" FOREIGN KEY ("creatorId") REFERENCES "Users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CreationDrafts" ADD CONSTRAINT "CreationDrafts_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CreationDrafts" ADD CONSTRAINT "CreationDrafts_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CreationDraftFiles" ADD CONSTRAINT "CreationDraftFiles_draftId_CreationDrafts_id_fkey" FOREIGN KEY ("draftId") REFERENCES "CreationDrafts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CreationDraftFiles" ADD CONSTRAINT "CreationDraftFiles_transcriptionId_Transcriptions_id_fkey" FOREIGN KEY ("transcriptionId") REFERENCES "Transcriptions"("id") ON DELETE SET NULL;