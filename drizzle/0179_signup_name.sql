ALTER TABLE "user" ADD COLUMN "signup_name" text;--> statement-breakpoint
-- plans/204-one-display-name.md. One name from here on: the name customers already know a host by becomes her name
-- everywhere, and the name she signed up with is kept beside it (the right-hand sides read the row as it was).
-- Everyone else still carries the name they signed up with, and the new column stays empty until they change it.
-- Not for an account whose details are being removed: what it keeps, it keeps under the rules of the removal.
UPDATE "user" SET "signup_name" = "user"."name", "name" = "host_profiles"."display_name" FROM "host_profiles" WHERE "host_profiles"."user_id" = "user"."id" AND "user"."wiped_at" IS NULL AND "host_profiles"."display_name" <> "user"."name";
