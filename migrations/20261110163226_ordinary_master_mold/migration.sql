ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'CREDIT_PLAN_SET';--> statement-breakpoint
ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'CREDITS_GRANTED';--> statement-breakpoint
CREATE TABLE "CreditGrants" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"credits" integer NOT NULL,
	"reason" varchar(1000) NOT NULL,
	"authorId" integer,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Organizations" ADD COLUMN "monthlyCredits" integer;--> statement-breakpoint
ALTER TABLE "Organizations" ADD COLUMN "overageEnabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "Organizations" ADD COLUMN "overageCapCredits" integer;--> statement-breakpoint
CREATE INDEX "CreditGrants_organizationId_creationTimestamp_index" ON "CreditGrants" ("organizationId","creationTimestamp");--> statement-breakpoint
ALTER TABLE "CreditGrants" ADD CONSTRAINT "CreditGrants_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CreditGrants" ADD CONSTRAINT "CreditGrants_authorId_Users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "Users"("id") ON DELETE SET NULL;