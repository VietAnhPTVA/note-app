CREATE TABLE "reminder_snooze" (
	"user_id" text NOT NULL,
	"task_id" text NOT NULL,
	"date" date NOT NULL,
	"time" text NOT NULL,
	"remind_at" timestamp NOT NULL,
	CONSTRAINT "reminder_snooze_user_id_task_id_pk" PRIMARY KEY("user_id","task_id")
);
--> statement-breakpoint
ALTER TABLE "reminder_snooze" ADD CONSTRAINT "reminder_snooze_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;