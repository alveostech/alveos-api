CREATE TYPE "ASSISTANT_ACTION_STATUS" AS ENUM('PROPOSED', 'DONE', 'FAILED', 'DISMISSED');--> statement-breakpoint
CREATE TYPE "ASSISTANT_ACTION_TYPE" AS ENUM('CREATE_ISSUE', 'UPDATE_ISSUE', 'CREATE_ARTICLE_DRAFT', 'UPDATE_ARTICLE', 'SAVE_FILE_TO_KNOWLEDGE');--> statement-breakpoint
CREATE TABLE "AssistantActions" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"userId" integer NOT NULL,
	"type" "ASSISTANT_ACTION_TYPE" NOT NULL,
	"input" jsonb NOT NULL,
	"status" "ASSISTANT_ACTION_STATUS" DEFAULT 'PROPOSED'::"ASSISTANT_ACTION_STATUS" NOT NULL,
	"outcome" jsonb,
	"error" varchar(1000),
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"resolvedTimestamp" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "AssistantActions_userId_organizationId_index" ON "AssistantActions" ("userId","organizationId");--> statement-breakpoint
ALTER TABLE "AssistantActions" ADD CONSTRAINT "AssistantActions_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "AssistantActions" ADD CONSTRAINT "AssistantActions_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;