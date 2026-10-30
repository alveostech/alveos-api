ALTER TYPE "ISSUE_EVENT_KIND" ADD VALUE 'CHECKLIST_ITEM_ADDED';--> statement-breakpoint
ALTER TYPE "ISSUE_EVENT_KIND" ADD VALUE 'CHECKLIST_ITEM_UPDATED';--> statement-breakpoint
CREATE TABLE "IssueChecklistItems" (
	"id" serial PRIMARY KEY,
	"issueId" integer NOT NULL,
	"text" text NOT NULL,
	"creatorId" integer,
	"assigneeId" integer,
	"due" date,
	"reminder" boolean DEFAULT false NOT NULL,
	"doneAt" timestamp with time zone,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"updateTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "IssueChecklistItems_issueId_index" ON "IssueChecklistItems" ("issueId");--> statement-breakpoint
CREATE INDEX "IssueChecklistItems_assigneeId_index" ON "IssueChecklistItems" ("assigneeId");--> statement-breakpoint
ALTER TABLE "IssueChecklistItems" ADD CONSTRAINT "IssueChecklistItems_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueChecklistItems" ADD CONSTRAINT "IssueChecklistItems_creatorId_Users_id_fkey" FOREIGN KEY ("creatorId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "IssueChecklistItems" ADD CONSTRAINT "IssueChecklistItems_assigneeId_Users_id_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Users"("id") ON DELETE SET NULL;