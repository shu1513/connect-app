ALTER TABLE "site_switches" ALTER COLUMN "app_memberships" SET DEFAULT 'off';--> statement-breakpoint
ALTER TABLE "membership_months" ADD COLUMN "app_started_at" timestamp with time zone;--> statement-breakpoint
-- Memberships in the phone apps start "off" (plans/45-phone-apps/13-memberships.md, decision 7): nobody joins in an
-- app before "Cancel within 14 days" is in the apps too (part 13c). Until now the switch stood at "on" only because
-- that was where its column started, while no app could join or pay; it is turned off here, once. No app is in a
-- store yet. From here on only the founder moves this switch.
UPDATE "site_switches" SET "app_memberships" = 'off';
