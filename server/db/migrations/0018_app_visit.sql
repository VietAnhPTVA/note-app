CREATE TABLE "app_visit" (
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"installed" boolean NOT NULL,
	CONSTRAINT "app_visit_user_id_date_pk" PRIMARY KEY("user_id","date")
);
--> statement-breakpoint
ALTER TABLE "app_visit" ADD CONSTRAINT "app_visit_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "app_visit_date_idx" ON "app_visit" USING btree ("date");