CREATE TYPE "ISSUE_CHANNEL" AS ENUM('INTERNAL', 'PUBLIC_PAGE', 'EMAIL');--> statement-breakpoint
CREATE TYPE "ISSUE_PRIORITY" AS ENUM('URGENT', 'HIGH', 'MEDIUM', 'LOW');--> statement-breakpoint
CREATE TYPE "ISSUE_EVENT_KIND" AS ENUM('CREATED', 'STATUS_CHANGED', 'ASSIGNEE_CHANGED', 'PRIORITY_CHANGED', 'DUE_CHANGED', 'LABELS_CHANGED');--> statement-breakpoint
CREATE TABLE "Issues" (
	"id" serial PRIMARY KEY,
	"departmentId" integer NOT NULL,
	"number" integer NOT NULL,
	"typeId" integer NOT NULL,
	"statusId" integer NOT NULL,
	"priority" "ISSUE_PRIORITY" NOT NULL,
	"assigneeId" integer,
	"creatorId" integer,
	"title" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"due" date,
	"labels" text[] DEFAULT '{}'::text[] NOT NULL,
	"requesterName" varchar(255),
	"channel" "ISSUE_CHANNEL" DEFAULT 'INTERNAL'::"ISSUE_CHANNEL" NOT NULL,
	"openedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updateTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"closedAt" timestamp with time zone,
	CONSTRAINT "Issues_departmentId_number_unique" UNIQUE("departmentId","number")
);
--> statement-breakpoint
CREATE TABLE "IssueEvents" (
	"id" serial PRIMARY KEY,
	"issueId" integer NOT NULL,
	"actorId" integer,
	"kind" "ISSUE_EVENT_KIND" NOT NULL,
	"payload" jsonb NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Departments" ADD COLUMN "nextIssueNumber" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE INDEX "Issues_departmentId_statusId_index" ON "Issues" ("departmentId","statusId");--> statement-breakpoint
CREATE INDEX "Issues_assigneeId_index" ON "Issues" ("assigneeId");--> statement-breakpoint
CREATE INDEX "IssueEvents_issueId_creationTimestamp_index" ON "IssueEvents" ("issueId","creationTimestamp");--> statement-breakpoint
ALTER TABLE "Issues" ADD CONSTRAINT "Issues_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Issues" ADD CONSTRAINT "Issues_typeId_IssueTypes_id_fkey" FOREIGN KEY ("typeId") REFERENCES "IssueTypes"("id");--> statement-breakpoint
ALTER TABLE "Issues" ADD CONSTRAINT "Issues_statusId_IssueStatuses_id_fkey" FOREIGN KEY ("statusId") REFERENCES "IssueStatuses"("id");--> statement-breakpoint
ALTER TABLE "Issues" ADD CONSTRAINT "Issues_assigneeId_Users_id_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "Issues" ADD CONSTRAINT "Issues_creatorId_Users_id_fkey" FOREIGN KEY ("creatorId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "IssueEvents" ADD CONSTRAINT "IssueEvents_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueEvents" ADD CONSTRAINT "IssueEvents_actorId_Users_id_fkey" FOREIGN KEY ("actorId") REFERENCES "Users"("id") ON DELETE SET NULL;