ALTER TABLE "host_settings" ADD COLUMN "payout_setup_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "host_settings" ADD COLUMN "payouts_ready_first_at" timestamp with time zone;--> statement-breakpoint
-- An account that is ready today was found ready before this part: it is marked, so that no email is ever written about it (plans/175).
UPDATE "host_settings" SET "payouts_ready_first_at" = coalesce("payouts_checked_at", now()) WHERE "payouts_ready";