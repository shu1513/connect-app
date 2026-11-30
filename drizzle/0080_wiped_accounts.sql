ALTER TABLE "user" ADD COLUMN "wiped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "wipe_finished_at" timestamp with time zone;--> statement-breakpoint
-- The raw copies of what Stripe sent (plans/45-phone-apps/19c, the second revision): a message that has been handled
-- keeps its number and its kind, so that a repeat is still recognised, and no longer its text. From now on the text is
-- emptied in the same write that marks a message as handled; the ones handled before are emptied here, once. A
-- message that is not handled yet keeps its text, to be tried again.
UPDATE "stripe_events" SET "payload" = '' WHERE "processed_at" IS NOT NULL;
