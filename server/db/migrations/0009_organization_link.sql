CREATE TABLE "organization_link" (
	"organization_id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	CONSTRAINT "organization_link_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "organization_link" ADD CONSTRAINT "organization_link_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;