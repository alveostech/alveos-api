ALTER TABLE "KnowledgeItems" ADD COLUMN "content" text;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD COLUMN "url" varchar(2048);--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_article_fields" CHECK ("type" <> 'ARTICLE' OR "content" IS NOT NULL);--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_website_fields" CHECK ("type" <> 'WEBSITE' OR "url" IS NOT NULL);