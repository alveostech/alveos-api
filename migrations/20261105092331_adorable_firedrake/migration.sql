CREATE TYPE "ASSISTANT_FILE_STATUS" AS ENUM('PENDING', 'READY');--> statement-breakpoint
CREATE TABLE "AssistantFiles" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"uploaderId" integer NOT NULL,
	"s3Key" varchar(1024) NOT NULL UNIQUE,
	"fileName" varchar(255) NOT NULL,
	"mimeType" varchar(255) NOT NULL,
	"size" integer NOT NULL,
	"status" "ASSISTANT_FILE_STATUS" DEFAULT 'PENDING'::"ASSISTANT_FILE_STATUS" NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "AssistantFiles_uploaderId_organizationId_index" ON "AssistantFiles" ("uploaderId","organizationId");--> statement-breakpoint
ALTER TABLE "AssistantFiles" ADD CONSTRAINT "AssistantFiles_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "AssistantFiles" ADD CONSTRAINT "AssistantFiles_uploaderId_Users_id_fkey" FOREIGN KEY ("uploaderId") REFERENCES "Users"("id") ON DELETE CASCADE;