CREATE TABLE "ProjectKnowledgeItems" (
	"id" serial PRIMARY KEY,
	"projectId" integer NOT NULL,
	"itemId" integer NOT NULL,
	"linkedById" integer,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ProjectKnowledgeItems_projectId_itemId_unique" UNIQUE("projectId","itemId")
);
--> statement-breakpoint
CREATE INDEX "ProjectKnowledgeItems_itemId_index" ON "ProjectKnowledgeItems" ("itemId");--> statement-breakpoint
ALTER TABLE "ProjectKnowledgeItems" ADD CONSTRAINT "ProjectKnowledgeItems_projectId_Projects_id_fkey" FOREIGN KEY ("projectId") REFERENCES "Projects"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ProjectKnowledgeItems" ADD CONSTRAINT "ProjectKnowledgeItems_itemId_KnowledgeItems_id_fkey" FOREIGN KEY ("itemId") REFERENCES "KnowledgeItems"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ProjectKnowledgeItems" ADD CONSTRAINT "ProjectKnowledgeItems_linkedById_Users_id_fkey" FOREIGN KEY ("linkedById") REFERENCES "Users"("id") ON DELETE SET NULL;