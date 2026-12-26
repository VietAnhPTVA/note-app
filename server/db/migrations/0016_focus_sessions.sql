CREATE TABLE "focus_session" (
	"user_id" text NOT NULL,
	"id" text NOT NULL,
	"task_id" text,
	"title" text,
	"date" date NOT NULL,
	"ended_at" timestamp NOT NULL,
	"minutes" integer NOT NULL,
	"completed" boolean NOT NULL,
	CONSTRAINT "focus_session_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
ALTER TABLE "focus_session" ADD CONSTRAINT "focus_session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "focus_session_user_date_idx" ON "focus_session" USING btree ("user_id","date");