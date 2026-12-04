ALTER TABLE "user" ADD COLUMN "host_last_active_at" timestamp with time zone;--> statement-breakpoint
-- For the people who host today, the date starts at their latest sign-in that is still on record, or else at the
-- day the account was made (plans/79-silent-host-is-sent-her-earnings.md, decision 6). Nobody else gets one.
UPDATE "user" SET "host_last_active_at" = coalesce((SELECT max("session"."updated_at") FROM "session" WHERE "session"."user_id" = "user"."id"), "user"."created_at") WHERE EXISTS (SELECT 1 FROM "host_profiles" WHERE "host_profiles"."user_id" = "user"."id");
