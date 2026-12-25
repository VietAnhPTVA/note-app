CREATE TABLE "reminder_preference" (
	"user_id" text PRIMARY KEY NOT NULL,
	"lead_minutes" integer,
	"day_before" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sent_reminder" (
	"session_id" text NOT NULL,
	"tag" text NOT NULL,
	"sent_at" timestamp NOT NULL,
	CONSTRAINT "sent_reminder_session_id_tag_pk" PRIMARY KEY("session_id","tag")
);
--> statement-breakpoint
ALTER TABLE "reminder_preference" ADD CONSTRAINT "reminder_preference_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sent_reminder" ADD CONSTRAINT "sent_reminder_session_id_push_subscription_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."push_subscription"("session_id") ON DELETE cascade ON UPDATE no action;