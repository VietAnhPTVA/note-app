CREATE TABLE "storage_limit" (
	"user_id" text PRIMARY KEY NOT NULL,
	"megabytes" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "storage_limit" ADD CONSTRAINT "storage_limit_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;