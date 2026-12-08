ALTER TABLE "calls" ADD COLUMN "miss_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "host_missed" boolean;--> statement-breakpoint
ALTER TABLE "host_profiles" ADD COLUMN "calls_paused_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "host_profiles" ADD COLUMN "calls_pause_lift" text;--> statement-breakpoint
ALTER TABLE "host_profiles" ADD COLUMN "missed_in_a_row" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "host_profiles" ADD COLUMN "calls_on_trial" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "host_profiles" ADD COLUMN "calls_count_from" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "membership_months" ADD COLUMN "host_calls_paused_at" timestamp with time zone;--> statement-breakpoint
-- Nobody is judged for the past: a call that has begun by now is marked as looked at (plans/99-host-misses-calls.md).
UPDATE "calls" SET "miss_checked_at" = now() WHERE "starts_at" <= now();--> statement-breakpoint
CREATE INDEX "calls_miss_due_idx" ON "calls" USING btree ("starts_at") WHERE "calls"."miss_checked_at" is null and "calls"."closed_at" is not null;