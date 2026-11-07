ALTER TYPE "AI_USAGE_OPERATION" ADD VALUE 'TRANSCRIPTION';--> statement-breakpoint
ALTER TABLE "AiUsage" ADD COLUMN "audioSeconds" integer;