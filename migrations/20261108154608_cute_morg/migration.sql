ALTER TABLE "KnowledgeFolders" ADD COLUMN "projectId" integer;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "projectId" integer;--> statement-breakpoint
ALTER TABLE "KnowledgeChunks" ADD COLUMN "projectId" integer;--> statement-breakpoint
CREATE INDEX "KnowledgeFolders_projectId_index" ON "KnowledgeFolders" ("projectId");--> statement-breakpoint
CREATE INDEX "KnowledgeItems_projectId_index" ON "KnowledgeItems" ("projectId");--> statement-breakpoint
CREATE INDEX "KnowledgeChunks_projectId_index" ON "KnowledgeChunks" ("projectId");--> statement-breakpoint
ALTER TABLE "KnowledgeFolders" ADD CONSTRAINT "KnowledgeFolders_projectId_Projects_id_fkey" FOREIGN KEY ("projectId") REFERENCES "Projects"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_projectId_Projects_id_fkey" FOREIGN KEY ("projectId") REFERENCES "Projects"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeChunks" ADD CONSTRAINT "KnowledgeChunks_projectId_Projects_id_fkey" FOREIGN KEY ("projectId") REFERENCES "Projects"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeFolders" ADD CONSTRAINT "KnowledgeFolders_one_space" CHECK ("departmentId" IS NULL OR "projectId" IS NULL);--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_one_space" CHECK ("departmentId" IS NULL OR "projectId" IS NULL);