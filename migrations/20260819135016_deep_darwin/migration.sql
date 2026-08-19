CREATE TABLE "Users" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL UNIQUE,
	"creationTimestamp" timestamp with time zone DEFAULT now() NOT NULL
);
