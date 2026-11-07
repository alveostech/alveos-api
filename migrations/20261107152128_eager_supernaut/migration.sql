CREATE TYPE "TRANSCRIPTION_FAILURE" AS ENUM('UNSUPPORTED', 'UNAVAILABLE', 'FAILED');--> statement-breakpoint
CREATE TYPE "TRANSCRIPTION_PROVIDER" AS ENUM('MOCK', 'AWS_TRANSCRIBE');--> statement-breakpoint
CREATE TYPE "TRANSCRIPTION_SOURCE" AS ENUM('ASSISTANT_FILE', 'ISSUE_ATTACHMENT');--> statement-breakpoint
CREATE TYPE "TRANSCRIPTION_STATUS" AS ENUM('QUEUED', 'PROCESSING', 'DONE', 'FAILED');--> statement-breakpoint
CREATE TABLE "Transcriptions" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"uploaderId" integer,
	"source" "TRANSCRIPTION_SOURCE" NOT NULL,
	"s3Key" varchar(1024) NOT NULL,
	"mimeType" varchar(255) NOT NULL,
	"provider" "TRANSCRIPTION_PROVIDER" NOT NULL,
	"status" "TRANSCRIPTION_STATUS" DEFAULT 'QUEUED'::"TRANSCRIPTION_STATUS" NOT NULL,
	"failure" "TRANSCRIPTION_FAILURE",
	"providerJobId" varchar(255),
	"durationSeconds" integer NOT NULL,
	"language" varchar(32),
	"lines" jsonb,
	"startedTimestamp" timestamp with time zone,
	"finishedTimestamp" timestamp with time zone,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "Transcriptions_organizationId_index" ON "Transcriptions" ("organizationId");--> statement-breakpoint
ALTER TABLE "Transcriptions" ADD CONSTRAINT "Transcriptions_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Transcriptions" ADD CONSTRAINT "Transcriptions_uploaderId_Users_id_fkey" FOREIGN KEY ("uploaderId") REFERENCES "Users"("id") ON DELETE SET NULL;