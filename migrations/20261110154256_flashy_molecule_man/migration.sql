ALTER TYPE "STAFF_AUDIT_ACTION" ADD VALUE 'AI_MODEL_PRICE_SET';--> statement-breakpoint
CREATE TABLE "AiModelPrices" (
	"id" serial PRIMARY KEY,
	"modelId" varchar(255) NOT NULL,
	"inputMicroUsdPerMTok" integer NOT NULL,
	"outputMicroUsdPerMTok" integer NOT NULL,
	"audioMicroUsdPerMinute" integer,
	"authorId" integer,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AiUsage" ADD COLUMN "costMicroUsd" bigint;--> statement-breakpoint
CREATE INDEX "AiModelPrices_modelId_creationTimestamp_index" ON "AiModelPrices" ("modelId","creationTimestamp");--> statement-breakpoint
ALTER TABLE "AiModelPrices" ADD CONSTRAINT "AiModelPrices_authorId_Users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "Users"("id") ON DELETE SET NULL;