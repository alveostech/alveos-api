CREATE TABLE "Sessions" (
	"id" varchar(128) PRIMARY KEY,
	"userId" integer NOT NULL,
	"cookie" jsonb NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "Users" ADD COLUMN "passwordHash" varchar(255);--> statement-breakpoint
ALTER TABLE "Users" ADD COLUMN "role" varchar(32) DEFAULT 'customer' NOT NULL;--> statement-breakpoint
ALTER TABLE "Users" ADD COLUMN "blocked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "Sessions" ADD CONSTRAINT "Sessions_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;