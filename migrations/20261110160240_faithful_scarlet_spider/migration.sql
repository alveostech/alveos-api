ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'USER_BLOCKED';--> statement-breakpoint
ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'USER_UNBLOCKED';--> statement-breakpoint
ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'ORGANIZATION_BLOCKED';--> statement-breakpoint
ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'ORGANIZATION_UNBLOCKED';--> statement-breakpoint
ALTER TABLE "Organizations" ADD COLUMN "blockedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "Organizations" ADD COLUMN "blockedReason" varchar(1000);--> statement-breakpoint
ALTER TABLE "Organizations" ADD COLUMN "blockedById" integer;--> statement-breakpoint
ALTER TABLE "Organizations" ADD CONSTRAINT "Organizations_blockedById_Users_id_fkey" FOREIGN KEY ("blockedById") REFERENCES "Users"("id") ON DELETE SET NULL;