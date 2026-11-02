CREATE TYPE "AI_USAGE_OPERATION" AS ENUM('KNOWLEDGE_INDEXING', 'KNOWLEDGE_SEARCH', 'ISSUE_INDEXING', 'ISSUE_SEARCH');--> statement-breakpoint
CREATE TABLE "AiUsage" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"userId" integer,
	"operation" "AI_USAGE_OPERATION" NOT NULL,
	"modelId" varchar(255) NOT NULL,
	"inputTokens" integer NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "AiUsage_organizationId_creationTimestamp_index" ON "AiUsage" ("organizationId","creationTimestamp");--> statement-breakpoint
ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "AiUsage" ADD CONSTRAINT "AiUsage_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE SET NULL;