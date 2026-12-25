CREATE TABLE "day_note" (
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"content" text NOT NULL,
	CONSTRAINT "day_note_user_id_date_pk" PRIMARY KEY("user_id","date")
);
--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "priority" text DEFAULT 'normal' NOT NULL;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "label" text;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "note" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "steps" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "repeat" text;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "repeat_until" date;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "series_id" text;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "series_date" date;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "cancelled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "day_note" ADD CONSTRAINT "day_note_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_series_id_task_id_fk" FOREIGN KEY ("series_id") REFERENCES "public"."task"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_series_date_idx" ON "task" USING btree ("series_id","series_date");