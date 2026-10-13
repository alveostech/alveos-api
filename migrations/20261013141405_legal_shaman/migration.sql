CREATE TABLE "OidcModels" (
	"model" varchar(64),
	"id" varchar(255),
	"payload" jsonb NOT NULL,
	"uid" varchar(255),
	"grantId" varchar(255),
	"clientId" varchar(255),
	"accountId" integer,
	"expiresAt" timestamp with time zone,
	"consumedAt" timestamp with time zone,
	CONSTRAINT "OidcModels_pkey" PRIMARY KEY("model","id")
);
--> statement-breakpoint
CREATE INDEX "OidcModels_uid_index" ON "OidcModels" ("uid");--> statement-breakpoint
CREATE INDEX "OidcModels_grantId_index" ON "OidcModels" ("grantId");--> statement-breakpoint
CREATE INDEX "OidcModels_accountId_clientId_index" ON "OidcModels" ("accountId","clientId");--> statement-breakpoint
CREATE INDEX "OidcModels_expiresAt_index" ON "OidcModels" ("expiresAt");--> statement-breakpoint
ALTER TABLE "OidcModels" ADD CONSTRAINT "OidcModels_accountId_Users_id_fkey" FOREIGN KEY ("accountId") REFERENCES "Users"("id") ON DELETE CASCADE;