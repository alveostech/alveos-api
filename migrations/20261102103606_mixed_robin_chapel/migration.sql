CREATE TYPE "ISSUE_VIEW_LAYOUT" AS ENUM('BOARD', 'LIST');--> statement-breakpoint
CREATE TABLE "IssueViews" (
	"id" serial PRIMARY KEY,
	"departmentId" integer NOT NULL,
	"ownerId" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"layout" "ISSUE_VIEW_LAYOUT" DEFAULT 'BOARD'::"ISSUE_VIEW_LAYOUT" NOT NULL,
	"filters" jsonb DEFAULT '[]' NOT NULL,
	"hiddenStatusIds" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"shared" boolean DEFAULT false NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"updateTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "IssueViews_departmentId_index" ON "IssueViews" ("departmentId");--> statement-breakpoint
ALTER TABLE "IssueViews" ADD CONSTRAINT "IssueViews_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueViews" ADD CONSTRAINT "IssueViews_ownerId_Users_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "Users"("id") ON DELETE CASCADE;