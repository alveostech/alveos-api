ALTER TABLE "Issues" ADD COLUMN "slaStoppedSince" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "Issues" ADD COLUMN "slaStoppedMinutes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "Issues" ADD COLUMN "firstResponseMinutes" integer;--> statement-breakpoint
ALTER TABLE "Issues" ADD COLUMN "firstResponseBreachNotifiedAt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "Issues" ADD COLUMN "resolutionBreachNotifiedAt" timestamp with time zone;