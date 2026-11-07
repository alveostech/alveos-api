ALTER TABLE "IssueAttachments" ADD COLUMN "durationSeconds" integer;--> statement-breakpoint
ALTER TABLE "IssueAttachments" ADD COLUMN "transcriptionId" integer;--> statement-breakpoint
ALTER TABLE "IssueAttachments" ALTER COLUMN "size" SET DATA TYPE bigint USING "size"::bigint;--> statement-breakpoint
CREATE INDEX "IssueAttachments_transcriptionId_index" ON "IssueAttachments" ("transcriptionId");--> statement-breakpoint
ALTER TABLE "IssueAttachments" ADD CONSTRAINT "IssueAttachments_transcriptionId_Transcriptions_id_fkey" FOREIGN KEY ("transcriptionId") REFERENCES "Transcriptions"("id") ON DELETE SET NULL;