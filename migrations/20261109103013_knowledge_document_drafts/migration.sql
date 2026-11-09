CREATE TYPE "KNOWLEDGE_DRAFT_FAILURE" AS ENUM('UNSUPPORTED', 'UNAVAILABLE', 'FAILED');--> statement-breakpoint
CREATE TYPE "KNOWLEDGE_DRAFT_STATUS" AS ENUM('PROCESSING', 'DONE', 'FAILED');--> statement-breakpoint
ALTER TYPE "TRANSCRIPTION_SOURCE" ADD VALUE 'KNOWLEDGE_DOCUMENT';--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "durationSeconds" integer;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "transcriptionId" integer;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "draftStatus" "KNOWLEDGE_DRAFT_STATUS";--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "draftFailure" "KNOWLEDGE_DRAFT_FAILURE";--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "sourceDocumentId" integer;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ALTER COLUMN "size" SET DATA TYPE bigint USING "size"::bigint;--> statement-breakpoint
CREATE INDEX "KnowledgeItems_sourceDocumentId_index" ON "KnowledgeItems" ("sourceDocumentId");--> statement-breakpoint
CREATE INDEX "KnowledgeItems_transcriptionId_index" ON "KnowledgeItems" ("transcriptionId");--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_transcriptionId_Transcriptions_id_fkey" FOREIGN KEY ("transcriptionId") REFERENCES "Transcriptions"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_sourceDocumentId_KnowledgeItems_id_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "KnowledgeItems"("id") ON DELETE SET NULL;