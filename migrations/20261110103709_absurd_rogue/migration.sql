ALTER TABLE "Departments" ADD COLUMN "archivedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "Departments" ADD COLUMN "archivedById" integer;--> statement-breakpoint
ALTER TABLE "Departments" ADD CONSTRAINT "Departments_archivedById_Users_id_fkey" FOREIGN KEY ("archivedById") REFERENCES "Users"("id") ON DELETE SET NULL;