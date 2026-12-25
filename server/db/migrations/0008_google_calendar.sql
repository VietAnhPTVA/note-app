CREATE TABLE "google_calendar" (
	"user_id" text PRIMARY KEY NOT NULL,
	"google_id" text NOT NULL,
	"email" text NOT NULL,
	"refresh_token" text,
	"calendar_id" text NOT NULL,
	"time_zone" text NOT NULL,
	"since" date NOT NULL,
	"sync_token" text,
	"synced_at" timestamp,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "google_event" (
	"user_id" text NOT NULL,
	"event_id" text NOT NULL,
	"task_id" text,
	"minutes" integer NOT NULL,
	"local" jsonb NOT NULL,
	"remote" jsonb NOT NULL,
	"unsupported" boolean DEFAULT false NOT NULL,
	CONSTRAINT "google_event_user_id_event_id_pk" PRIMARY KEY("user_id","event_id")
);
--> statement-breakpoint
ALTER TABLE "google_calendar" ADD CONSTRAINT "google_calendar_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "google_event" ADD CONSTRAINT "google_event_user_id_google_calendar_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."google_calendar"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "google_event_task_id_idx" ON "google_event" USING btree ("user_id","task_id");