CREATE TYPE "CODE_TYPE" AS ENUM('INVITE', 'RESET_PASSWORD');--> statement-breakpoint
CREATE TABLE "Codes" (
	"id" serial PRIMARY KEY,
	"codeHash" varchar(64) NOT NULL UNIQUE,
	"type" "CODE_TYPE" NOT NULL,
	"userId" integer NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"usedAt" timestamp with time zone,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "Codes_userId_type_index" ON "Codes" ("userId","type");--> statement-breakpoint
ALTER TABLE "Codes" ADD CONSTRAINT "Codes_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;