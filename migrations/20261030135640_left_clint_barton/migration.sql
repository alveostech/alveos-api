CREATE TYPE "CUSTOM_FIELD_KIND" AS ENUM('TEXT', 'SINGLE_SELECT', 'MULTI_SELECT', 'DATE');--> statement-breakpoint
ALTER TYPE "ISSUE_EVENT_KIND" ADD VALUE 'FIELD_VALUE_CHANGED';--> statement-breakpoint
CREATE TABLE "CustomFields" (
	"id" serial PRIMARY KEY,
	"departmentId" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"kind" "CUSTOM_FIELD_KIND" NOT NULL,
	"archivedAt" timestamp with time zone,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "CustomFieldOptions" (
	"id" serial PRIMARY KEY,
	"fieldId" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"position" integer NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "IssueTypeFields" (
	"id" serial PRIMARY KEY,
	"typeId" integer NOT NULL,
	"fieldId" integer NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "IssueTypeFields_typeId_fieldId_unique" UNIQUE("typeId","fieldId")
);
--> statement-breakpoint
CREATE TABLE "IssueFieldValues" (
	"id" serial PRIMARY KEY,
	"issueId" integer NOT NULL,
	"fieldId" integer NOT NULL,
	"text" text,
	"date" date,
	"optionId" integer
);
--> statement-breakpoint
CREATE INDEX "CustomFields_departmentId_index" ON "CustomFields" ("departmentId");--> statement-breakpoint
CREATE INDEX "CustomFieldOptions_fieldId_position_index" ON "CustomFieldOptions" ("fieldId","position");--> statement-breakpoint
CREATE INDEX "IssueTypeFields_fieldId_index" ON "IssueTypeFields" ("fieldId");--> statement-breakpoint
CREATE INDEX "IssueFieldValues_issueId_fieldId_index" ON "IssueFieldValues" ("issueId","fieldId");--> statement-breakpoint
CREATE INDEX "IssueFieldValues_fieldId_index" ON "IssueFieldValues" ("fieldId");--> statement-breakpoint
CREATE INDEX "IssueFieldValues_optionId_index" ON "IssueFieldValues" ("optionId");--> statement-breakpoint
ALTER TABLE "CustomFields" ADD CONSTRAINT "CustomFields_departmentId_Departments_id_fkey" FOREIGN KEY ("departmentId") REFERENCES "Departments"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "CustomFieldOptions" ADD CONSTRAINT "CustomFieldOptions_fieldId_CustomFields_id_fkey" FOREIGN KEY ("fieldId") REFERENCES "CustomFields"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueTypeFields" ADD CONSTRAINT "IssueTypeFields_typeId_IssueTypes_id_fkey" FOREIGN KEY ("typeId") REFERENCES "IssueTypes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueTypeFields" ADD CONSTRAINT "IssueTypeFields_fieldId_CustomFields_id_fkey" FOREIGN KEY ("fieldId") REFERENCES "CustomFields"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueFieldValues" ADD CONSTRAINT "IssueFieldValues_issueId_Issues_id_fkey" FOREIGN KEY ("issueId") REFERENCES "Issues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueFieldValues" ADD CONSTRAINT "IssueFieldValues_fieldId_CustomFields_id_fkey" FOREIGN KEY ("fieldId") REFERENCES "CustomFields"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "IssueFieldValues" ADD CONSTRAINT "IssueFieldValues_optionId_CustomFieldOptions_id_fkey" FOREIGN KEY ("optionId") REFERENCES "CustomFieldOptions"("id") ON DELETE CASCADE;