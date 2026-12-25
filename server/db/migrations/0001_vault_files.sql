CREATE TABLE "organization_file" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"uploader_id" text,
	"name" text NOT NULL,
	"content" "bytea" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vault" (
	"user_id" text PRIMARY KEY NOT NULL,
	"password_key" text NOT NULL,
	"recovery_key" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vault_item" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"data" text NOT NULL,
	"content" "bytea",
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organization_file" ADD CONSTRAINT "organization_file_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_file" ADD CONSTRAINT "organization_file_uploader_id_user_id_fk" FOREIGN KEY ("uploader_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vault" ADD CONSTRAINT "vault_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vault_item" ADD CONSTRAINT "vault_item_user_id_vault_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."vault"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "organization_file_organization_id_idx" ON "organization_file" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "vault_item_user_id_idx" ON "vault_item" USING btree ("user_id");