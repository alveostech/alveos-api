CREATE TYPE "KNOWLEDGE_DOCUMENT_STATUS" AS ENUM('PENDING', 'READY');--> statement-breakpoint
CREATE TYPE "KNOWLEDGE_ITEM_TYPE" AS ENUM('ARTICLE', 'DOCUMENT', 'WEBSITE');--> statement-breakpoint
CREATE TABLE "KnowledgeFolders" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"departmentId" integer,
	"parentId" integer,
	"name" varchar(255) NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"updateTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "KnowledgeItems" (
	"id" serial PRIMARY KEY,
	"organizationId" integer NOT NULL,
	"departmentId" integer,
	"folderId" integer,
	"type" "KNOWLEDGE_ITEM_TYPE" NOT NULL,
	"title" varchar(255) NOT NULL,
	"authorId" integer,
	"s3Key" varchar(1024) UNIQUE,
	"mimeType" varchar(255),
	"size" integer,
	"documentStatus" "KNOWLEDGE_DOCUMENT_STATUS",
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"updateTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "KnowledgeItems_document_fields" CHECK ("type" <> 'DOCUMENT' OR ("s3Key" IS NOT NULL AND "mimeType" IS NOT NULL AND "size" IS NOT NULL AND "documentStatus" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX "KnowledgeFolders_organizationId_departmentId_index" ON "KnowledgeFolders" ("organizationId","departmentId");--> statement-breakpoint
CREATE INDEX "KnowledgeFolders_parentId_index" ON "KnowledgeFolders" ("parentId");--> statement-breakpoint
CREATE INDEX "KnowledgeItems_organizationId_departmentId_index" ON "KnowledgeItems" ("organizationId","departmentId");--> statement-breakpoint
CREATE INDEX "KnowledgeItems_folderId_index" ON "KnowledgeItems" ("folderId");--> statement-breakpoint
ALTER TABLE "KnowledgeFolders" ADD CONSTRAINT "KnowledgeFolders_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeFolders" ADD CONSTRAINT "KnowledgeFolders_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeFolders" ADD CONSTRAINT "KnowledgeFolders_parentId_KnowledgeFolders_id_fkey" FOREIGN KEY ("parentId") REFERENCES "KnowledgeFolders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_organizationId_Organizations_id_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organizations"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_folderId_KnowledgeFolders_id_fkey" FOREIGN KEY ("folderId") REFERENCES "KnowledgeFolders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "KnowledgeItems" ADD CONSTRAINT "KnowledgeItems_authorId_Users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "Users"("id") ON DELETE SET NULL;