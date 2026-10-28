CREATE TYPE "ISSUE_STATUS_KIND" AS ENUM('OPEN', 'WAITING', 'DONE');--> statement-breakpoint
CREATE TYPE "ISSUE_TYPE_COLOR" AS ENUM('ZINC', 'RED', 'ORANGE', 'AMBER', 'GREEN', 'CYAN', 'BLUE', 'VIOLET');--> statement-breakpoint
CREATE TABLE "IssueStatuses" (
	"id" serial PRIMARY KEY,
	"departmentId" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"kind" "ISSUE_STATUS_KIND" NOT NULL,
	"position" integer NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "IssueTypes" (
	"id" serial PRIMARY KEY,
	"departmentId" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"color" "ISSUE_TYPE_COLOR" NOT NULL,
	"hasRequester" boolean DEFAULT false NOT NULL,
	"publicReplies" boolean DEFAULT false NOT NULL,
	"slaEnabled" boolean DEFAULT false NOT NULL,
	"slaTargets" jsonb NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"position" integer NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Departments" ADD COLUMN "issuePrefix" varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE "Departments" ADD COLUMN "autoCloseEnabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "Departments" ADD COLUMN "autoCloseDays" integer DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE "Departments" ADD CONSTRAINT "Departments_organizationId_issuePrefix_unique" UNIQUE("organizationId","issuePrefix");--> statement-breakpoint
CREATE INDEX "IssueStatuses_departmentId_position_index" ON "IssueStatuses" ("departmentId","position");--> statement-breakpoint
CREATE INDEX "IssueTypes_departmentId_position_index" ON "IssueTypes" ("departmentId","position");--> statement-breakpoint
CREATE UNIQUE INDEX "IssueTypes_one_requester_per_department" ON "IssueTypes" ("departmentId") WHERE "hasRequester";--> statement-breakpoint
ALTER TABLE "IssueStatuses" ADD CONSTRAINT "IssueStatuses_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueTypes" ADD CONSTRAINT "IssueTypes_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;