CREATE TYPE "PROJECT_ISSUE_SHARERS" AS ENUM('ADMINS', 'MEMBERS', 'EVERYONE');--> statement-breakpoint
CREATE TYPE "PROJECT_MEMBER_MANAGERS" AS ENUM('ADMINS', 'MEMBERS');--> statement-breakpoint
ALTER TABLE "Issues" ADD COLUMN "projectId" integer;--> statement-breakpoint
ALTER TABLE "Projects" ADD COLUMN "manageMembers" "PROJECT_MEMBER_MANAGERS" DEFAULT 'ADMINS'::"PROJECT_MEMBER_MANAGERS" NOT NULL;--> statement-breakpoint
ALTER TABLE "Projects" ADD COLUMN "defaultRole" "PROJECT_USER_ROLE" DEFAULT 'MEMBER'::"PROJECT_USER_ROLE" NOT NULL;--> statement-breakpoint
ALTER TABLE "Projects" ADD COLUMN "wholeDepartment" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "Projects" ADD COLUMN "shareIssues" "PROJECT_ISSUE_SHARERS" DEFAULT 'MEMBERS'::"PROJECT_ISSUE_SHARERS" NOT NULL;--> statement-breakpoint
ALTER TABLE "Projects" ADD COLUMN "showProjectName" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "Issues_projectId_index" ON "Issues" ("projectId");--> statement-breakpoint
ALTER TABLE "Issues" ADD CONSTRAINT "Issues_projectId_Projects_id_fkey" FOREIGN KEY ("projectId") REFERENCES "Projects"("id") ON DELETE SET NULL;