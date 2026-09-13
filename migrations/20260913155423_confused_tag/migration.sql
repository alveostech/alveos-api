CREATE TYPE "USER_ROLE" AS ENUM('CUSTOMER', 'STAFF');--> statement-breakpoint
CREATE TYPE "ORGANIZATION_USER_ROLE" AS ENUM('ADMIN', 'MEMBER');--> statement-breakpoint
CREATE TYPE "DEPARTMENT_USER_ROLE" AS ENUM('ADMIN', 'MEMBER');--> statement-breakpoint
CREATE TABLE "Users" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL UNIQUE,
	"passwordHash" varchar(255),
	"role" "USER_ROLE" DEFAULT 'CUSTOMER'::"USER_ROLE" NOT NULL,
	"blocked" boolean DEFAULT false NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Sessions" (
	"id" varchar(128) PRIMARY KEY,
	"userId" integer NOT NULL,
	"cookie" jsonb NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "Organizations" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "OrganizationUsers" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"userId" integer NOT NULL,
	"role" "ORGANIZATION_USER_ROLE" NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "OrganizationUsers_organizationId_userId_unique" UNIQUE("organizationId","userId")
);
--> statement-breakpoint
CREATE TABLE "Departments" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "DepartmentUsers" (
	"id" serial PRIMARY KEY,
	"departmentId" integer NOT NULL,
	"organizationUserId" integer NOT NULL,
	"role" "DEPARTMENT_USER_ROLE" NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "DepartmentUsers_departmentId_organizationUserId_unique" UNIQUE("departmentId","organizationUserId")
);
--> statement-breakpoint
ALTER TABLE "Sessions" ADD CONSTRAINT "Sessions_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "OrganizationUsers" ADD CONSTRAINT "OrganizationUsers_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "OrganizationUsers" ADD CONSTRAINT "OrganizationUsers_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "Departments" ADD CONSTRAINT "Departments_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "DepartmentUsers" ADD CONSTRAINT "DepartmentUsers_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "DepartmentUsers" ADD CONSTRAINT "DepartmentUsers_organizationUserId_OrganizationUsers_id_fkey" FOREIGN KEY ("organizationUserId") REFERENCES "OrganizationUsers"("id") ON DELETE CASCADE;