CREATE TABLE "pomodoro_alarm" (
	"session_id" text PRIMARY KEY NOT NULL,
	"phase" text NOT NULL,
	"ends_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pomodoro_alarm" ADD CONSTRAINT "pomodoro_alarm_session_id_push_subscription_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."push_subscription"("session_id") ON DELETE cascade ON UPDATE no action;