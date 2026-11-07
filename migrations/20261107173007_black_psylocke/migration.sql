CREATE TYPE "STAFF_AUDIT_ACTION" AS ENUM('STAFF_INVITED', 'STAFF_INVITE_RESENT', 'STAFF_REVOKED');--> statement-breakpoint
CREATE TABLE "StaffAuditLog" (
	"id" serial PRIMARY KEY,
	"actorId" integer,
	"action" "STAFF_AUDIT_ACTION" NOT NULL,
	"targetUserId" integer,
	"targetOrganizationId" integer,
	"details" jsonb NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "StaffAuditLog_creationTimestamp_index" ON "StaffAuditLog" ("creationTimestamp");--> statement-breakpoint
CREATE INDEX "StaffAuditLog_targetUserId_index" ON "StaffAuditLog" ("targetUserId");--> statement-breakpoint
CREATE INDEX "StaffAuditLog_targetOrganizationId_index" ON "StaffAuditLog" ("targetOrganizationId");--> statement-breakpoint
ALTER TABLE "StaffAuditLog" ADD CONSTRAINT "StaffAuditLog_actorId_Users_id_fkey" FOREIGN KEY ("actorId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "StaffAuditLog" ADD CONSTRAINT "StaffAuditLog_targetUserId_Users_id_fkey" FOREIGN KEY ("targetUserId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "StaffAuditLog" ADD CONSTRAINT "StaffAuditLog_targetOrganizationId_Organizations_id_fkey" FOREIGN KEY ("targetOrganizationId") REFERENCES "Organizations"("id") ON DELETE SET NULL;