ALTER TYPE "ASSISTANT_FILE_STATUS" ADD VALUE 'TRANSCRIBING' BEFORE 'READY';--> statement-breakpoint
ALTER TYPE "ASSISTANT_FILE_STATUS" ADD VALUE 'FAILED';--> statement-breakpoint
ALTER TABLE "AssistantFiles" ADD COLUMN "durationSeconds" integer;--> statement-breakpoint
ALTER TABLE "AssistantFiles" ADD COLUMN "transcriptionId" integer;--> statement-breakpoint
ALTER TABLE "AssistantFiles" ALTER COLUMN "size" SET DATA TYPE bigint USING "size"::bigint;--> statement-breakpoint
CREATE INDEX "AssistantFiles_transcriptionId_index" ON "AssistantFiles" ("transcriptionId");--> statement-breakpoint
ALTER TABLE "AssistantFiles" ADD CONSTRAINT "AssistantFiles_transcriptionId_Transcriptions_id_fkey" FOREIGN KEY ("transcriptionId") REFERENCES "Transcriptions"("id") ON DELETE SET NULL;