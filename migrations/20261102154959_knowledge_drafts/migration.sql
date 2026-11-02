ALTER TABLE "KnowledgeItems" ADD COLUMN "isDraft" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "sourceIssueId" integer;--> statement-breakpoint
CREATE INDEX "KnowledgeItems_sourceIssueId_index" ON "KnowledgeItems" ("sourceIssueId");--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_sourceIssueId_Issues_id_fkey" FOREIGN KEY ("sourceIssueId") REFERENCES "Issues"("id") ON DELETE SET NULL;