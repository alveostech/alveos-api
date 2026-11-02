CREATE TYPE "USER_LOCALE" AS ENUM('EN', 'IT', 'DE', 'RO');--> statement-breakpoint
ALTER TABLE "Users" ADD COLUMN "locale" "USER_LOCALE";