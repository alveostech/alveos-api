CREATE TYPE "PROJECT_STATUS" AS ENUM('ACTIVE', 'COMPLETED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "PROJECT_USER_ROLE" AS ENUM('ADMIN', 'MEMBER');--> statement-breakpoint
CREATE TABLE "Projects" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"leadDepartmentId" integer NOT NULL,
	"creatorId" integer,
	"name" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" "PROJECT_STATUS" DEFAULT 'ACTIVE'::"PROJECT_STATUS" NOT NULL,
	"startDate" date,
	"endDate" date,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"updateTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ProjectMembers" (
	"id" serial PRIMARY KEY,
	"projectId" integer NOT NULL,
	"organizationUserId" integer NOT NULL,
	"role" "PROJECT_USER_ROLE" NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ProjectMembers_projectId_organizationUserId_unique" UNIQUE("projectId","organizationUserId")
);
--> statement-breakpoint
ALTER TABLE "Projects" ADD CONSTRAINT "Projects_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Projects" ADD CONSTRAINT "Projects_leadDepartmentId_Departments_id_fkey" FOREIGN KEY ("leadDepartmentId") REFERENCES "Departments"("id");--> statement-breakpoint
ALTER TABLE "Projects" ADD CONSTRAINT "Projects_creatorId_Users_id_fkey" FOREIGN KEY ("creatorId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "ProjectMembers" ADD CONSTRAINT "ProjectMembers_projectId_Projects_id_fkey" FOREIGN KEY ("projectId") REFERENCES "Projects"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ProjectMembers" ADD CONSTRAINT "ProjectMembers_organizationUserId_OrganizationUsers_id_fkey" FOREIGN KEY ("organizationUserId") REFERENCES "OrganizationUsers"("id") ON DELETE CASCADE;