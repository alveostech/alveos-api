ALTER TYPE "ISSUE_EVENT_KIND" ADD VALUE 'SHARED';--> statement-breakpoint
ALTER TYPE "ISSUE_EVENT_KIND" ADD VALUE 'UNSHARED';--> statement-breakpoint
ALTER TYPE "ISSUE_EVENT_KIND" ADD VALUE 'DEPARTMENT_CHANGED';--> statement-breakpoint
CREATE TABLE "IssueShares" (
	"id" serial PRIMARY KEY,
	"issueId" integer NOT NULL,
	"userId" integer NOT NULL,
	"sharedById" integer,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "IssueShares_issueId_userId_unique" UNIQUE("issueId","userId")
);
--> statement-breakpoint
CREATE INDEX "IssueShares_userId_creationTimestamp_index" ON "IssueShares" ("userId","creationTimestamp");--> statement-breakpoint
ALTER TABLE "IssueShares" ADD CONSTRAINT "IssueShares_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueShares" ADD CONSTRAINT "IssueShares_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueShares" ADD CONSTRAINT "IssueShares_sharedById_Users_id_fkey" FOREIGN KEY ("sharedById") REFERENCES "Users"("id") ON DELETE SET NULL;