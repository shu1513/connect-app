ALTER TABLE "calls" ADD COLUMN "ended_now_free" boolean;--> statement-breakpoint
-- A pause for missed calls that was lifted before this rule existed: being away is counted from that lift
-- (plans/155), as it is for every lift from now on, so the first hourly look cannot undo it with older requests.
UPDATE "host_profiles" SET "calls_away_from" = "calls_count_from" WHERE "calls_count_from" IS NOT NULL AND "calls_away_from" IS NULL;
