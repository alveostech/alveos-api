CREATE TYPE "KNOWLEDGE_INDEX_PRIORITY" AS ENUM('HIGH', 'LOW');--> statement-breakpoint
CREATE TYPE "KNOWLEDGE_INDEX_STATUS" AS ENUM('PENDING', 'INDEXED', 'FAILED');--> statement-breakpoint
CREATE TABLE "KnowledgeChunks" (
	"id" serial PRIMARY KEY,
	"itemId" integer NOT NULL,
	"organizationId" integer NOT NULL,
	"departmentId" integer,
	"position" integer NOT NULL,
	"headingPath" text,
	"text" text NOT NULL,
	"embedding" vector(1024) NOT NULL,
	"modelId" varchar(255) NOT NULL,
	CONSTRAINT "KnowledgeChunks_itemId_position_unique" UNIQUE("itemId","position")
);
--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "indexStatus" "KNOWLEDGE_INDEX_STATUS" DEFAULT 'PENDING'::"KNOWLEDGE_INDEX_STATUS" NOT NULL;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "indexPriority" "KNOWLEDGE_INDEX_PRIORITY" DEFAULT 'HIGH'::"KNOWLEDGE_INDEX_PRIORITY" NOT NULL;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "indexedHash" varchar(64);--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "indexAttempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "indexError" text;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "indexedTimestamp" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "nextIndexAttemptTimestamp" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "KnowledgeItems_index_queue" ON "KnowledgeItems" ("indexPriority","nextIndexAttemptTimestamp","updateTimestamp") WHERE "indexStatus" = 'PENDING';--> statement-breakpoint
CREATE INDEX "KnowledgeChunks_organizationId_departmentId_index" ON "KnowledgeChunks" ("organizationId","departmentId");--> statement-breakpoint
CREATE INDEX "KnowledgeChunks_embedding_hnsw" ON "KnowledgeChunks" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
ALTER TABLE "KnowledgeChunks" ADD CONSTRAINT "KnowledgeChunks_itemId_KnowledgeItems_id_fkey" FOREIGN KEY ("itemId") REFERENCES "KnowledgeItems"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeChunks" ADD CONSTRAINT "KnowledgeChunks_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeChunks" ADD CONSTRAINT "KnowledgeChunks_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;