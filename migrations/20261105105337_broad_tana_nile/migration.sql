CREATE TYPE "ISSUE_SOURCE_FAILURE" AS ENUM('UNSUPPORTED', 'UNAVAILABLE', 'FAILED');--> statement-breakpoint
CREATE TYPE "ISSUE_SOURCE_STATUS" AS ENUM('PROCESSING', 'TO_REVIEW', 'PROCESSED', 'FAILED');--> statement-breakpoint
CREATE TABLE "IssueSources" (
	"id" serial PRIMARY KEY,
	"issueId" integer NOT NULL,
	"attachmentId" integer NOT NULL UNIQUE,
	"uploaderId" integer,
	"status" "ISSUE_SOURCE_STATUS" DEFAULT 'PROCESSING'::"ISSUE_SOURCE_STATUS" NOT NULL,
	"failure" "ISSUE_SOURCE_FAILURE",
	"review" jsonb,
	"draft" jsonb,
	"appliedChanges" jsonb,
	"processedById" integer,
	"processedTimestamp" timestamp with time zone,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "IssueEvents" ADD COLUMN "sourceId" integer;--> statement-breakpoint
ALTER TABLE "IssueMessages" ADD COLUMN "sourceId" integer;--> statement-breakpoint
CREATE INDEX "IssueSources_issueId_index" ON "IssueSources" ("issueId");--> statement-breakpoint
CREATE INDEX "IssueSources_uploaderId_status_index" ON "IssueSources" ("uploaderId","status");--> statement-breakpoint
ALTER TABLE "IssueEvents" ADD CONSTRAINT "IssueEvents_sourceId_IssueSources_id_fkey" FOREIGN KEY ("sourceId") REFERENCES "IssueSources"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "IssueMessages" ADD CONSTRAINT "IssueMessages_sourceId_IssueSources_id_fkey" FOREIGN KEY ("sourceId") REFERENCES "IssueSources"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "IssueSources" ADD CONSTRAINT "IssueSources_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueSources" ADD CONSTRAINT "IssueSources_attachmentId_IssueAttachments_id_fkey" FOREIGN KEY ("attachmentId") REFERENCES "IssueAttachments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueSources" ADD CONSTRAINT "IssueSources_uploaderId_Users_id_fkey" FOREIGN KEY ("uploaderId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "IssueSources" ADD CONSTRAINT "IssueSources_processedById_Users_id_fkey" FOREIGN KEY ("processedById") REFERENCES "Users"("id") ON DELETE SET NULL;