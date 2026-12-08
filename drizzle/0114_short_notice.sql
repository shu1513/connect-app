ALTER TABLE "host_calendars" ADD COLUMN "notice_minutes" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
-- A host on a notice of 1 day moves to 10 minutes, which the new column starts with (the founder, 8 December 2026).
-- A host who chose 2 or 3 days keeps it (plans/101-booking-on-short-notice.md, rule 8).
UPDATE "host_calendars" SET "notice_minutes" = "notice_hours" * 60 WHERE "notice_hours" IN (48, 72);
