ALTER TABLE "task" ADD COLUMN "completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "postponed_count" integer DEFAULT 0 NOT NULL;