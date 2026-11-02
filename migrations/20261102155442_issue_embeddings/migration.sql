CREATE TABLE "IssueEmbeddings" (
	"issueId" integer PRIMARY KEY,
	"departmentId" integer NOT NULL,
	"embedding" vector(1024),
	"modelId" varchar(255),
	"textHash" varchar(64),
	"sourceUpdateTimestamp" timestamp with time zone NOT NULL,
	"nextAttemptTimestamp" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX "IssueEmbeddings_departmentId_index" ON "IssueEmbeddings" ("departmentId");--> statement-breakpoint
CREATE INDEX "IssueEmbeddings_embedding_hnsw" ON "IssueEmbeddings" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
ALTER TABLE "IssueEmbeddings" ADD CONSTRAINT "IssueEmbeddings_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueEmbeddings" ADD CONSTRAINT "IssueEmbeddings_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;