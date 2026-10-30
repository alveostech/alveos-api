CREATE TYPE "ISSUE_ATTACHMENT_STATUS" AS ENUM('PENDING', 'READY');--> statement-breakpoint
CREATE TABLE "IssueMessages" (
	"id" serial PRIMARY KEY,
	"issueId" integer NOT NULL,
	"authorId" integer,
	"body" text NOT NULL,
	"internal" boolean DEFAULT false NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "IssueMentions" (
	"id" serial PRIMARY KEY,
	"messageId" integer NOT NULL,
	"issueId" integer NOT NULL,
	"userId" integer NOT NULL,
	"readTimestamp" timestamp with time zone,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "IssueMentions_messageId_userId_unique" UNIQUE("messageId","userId")
);
--> statement-breakpoint
CREATE TABLE "IssueAttachments" (
	"id" serial PRIMARY KEY,
	"issueId" integer NOT NULL,
	"messageId" integer,
	"uploaderId" integer,
	"s3Key" varchar(1024) NOT NULL UNIQUE,
	"fileName" varchar(255) NOT NULL,
	"mimeType" varchar(255) NOT NULL,
	"size" integer NOT NULL,
	"status" "ISSUE_ATTACHMENT_STATUS" DEFAULT 'PENDING'::"ISSUE_ATTACHMENT_STATUS" NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "IssueMessages_issueId_creationTimestamp_index" ON "IssueMessages" ("issueId","creationTimestamp");--> statement-breakpoint
CREATE INDEX "IssueMentions_userId_creationTimestamp_index" ON "IssueMentions" ("userId","creationTimestamp");--> statement-breakpoint
CREATE INDEX "IssueAttachments_messageId_index" ON "IssueAttachments" ("messageId");--> statement-breakpoint
ALTER TABLE "IssueMessages" ADD CONSTRAINT "IssueMessages_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueMessages" ADD CONSTRAINT "IssueMessages_authorId_Users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "Users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "IssueMentions" ADD CONSTRAINT "IssueMentions_messageId_IssueMessages_id_fkey" FOREIGN KEY ("messageId") REFERENCES "IssueMessages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueMentions" ADD CONSTRAINT "IssueMentions_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueMentions" ADD CONSTRAINT "IssueMentions_userId_Users_id_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueAttachments" ADD CONSTRAINT "IssueAttachments_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueAttachments" ADD CONSTRAINT "IssueAttachments_messageId_IssueMessages_id_fkey" FOREIGN KEY ("messageId") REFERENCES "IssueMessages"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueAttachments" ADD CONSTRAINT "IssueAttachments_uploaderId_Users_id_fkey" FOREIGN KEY ("uploaderId") REFERENCES "Users"("id") ON DELETE SET NULL;