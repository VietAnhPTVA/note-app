CREATE TABLE "task_label" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"organization_id" text,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "task_label_one_owner" CHECK (num_nonnulls("task_label"."user_id", "task_label"."organization_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "task_label" ADD CONSTRAINT "task_label_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_label" ADD CONSTRAINT "task_label_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_label_user_name_idx" ON "task_label" USING btree ("user_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "task_label_organization_name_idx" ON "task_label" USING btree ("organization_id",lower("name"));