CREATE TYPE "ASSISTANT_EXCHANGE_STATUS" AS ENUM('ANSWERING', 'ANSWERED', 'FAILED');--> statement-breakpoint
CREATE TABLE "AssistantConversations" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"userId" integer NOT NULL,
	"title" varchar(120) NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "AssistantExchanges" (
	"id" serial PRIMARY KEY,
	"conversationId" integer NOT NULL,
	"question" text NOT NULL,
	"status" "ASSISTANT_EXCHANGE_STATUS" DEFAULT 'ANSWERING'::"ASSISTANT_EXCHANGE_STATUS" NOT NULL,
	"answer" text,
	"links" jsonb DEFAULT '[]' NOT NULL,
	"sources" jsonb DEFAULT '[]' NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AssistantFiles" ADD COLUMN "exchangeId" integer;--> statement-breakpoint
ALTER TABLE "AssistantActions" ADD COLUMN "exchangeId" integer;--> statement-breakpoint
ALTER TABLE "AssistantActions" ADD COLUMN "evidence" jsonb;--> statement-breakpoint
CREATE INDEX "AssistantConversations_userId_organizationId_updatedTimestamp_index" ON "AssistantConversations" ("userId","organizationId","updatedTimestamp");--> statement-breakpoint
CREATE INDEX "AssistantExchanges_conversationId_index" ON "AssistantExchanges" ("conversationId");--> statement-breakpoint
CREATE INDEX "AssistantFiles_exchangeId_index" ON "AssistantFiles" ("exchangeId");--> statement-breakpoint
CREATE INDEX "AssistantActions_exchangeId_index" ON "AssistantActions" ("exchangeId");--> statement-breakpoint
ALTER TABLE "AssistantConversations" ADD CONSTRAINT "AssistantConversations_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "AssistantConversations" ADD CONSTRAINT "AssistantConversations_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "AssistantExchanges" ADD CONSTRAINT "AssistantExchanges_7c5drN0pOAEg_fkey" FOREIGN KEY ("conversationId") REFERENCES "AssistantConversations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "AssistantFiles" ADD CONSTRAINT "AssistantFiles_exchangeId_AssistantExchanges_id_fkey" FOREIGN KEY ("exchangeId") REFERENCES "AssistantExchanges"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "AssistantActions" ADD CONSTRAINT "AssistantActions_exchangeId_AssistantExchanges_id_fkey" FOREIGN KEY ("exchangeId") REFERENCES "AssistantExchanges"("id") ON DELETE SET NULL;