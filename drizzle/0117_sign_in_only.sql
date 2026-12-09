-- plans/106-sign-in-only.md: an account is connected by signing in at its network, and in no other way.
-- X is no longer one of the networks. An X account was only ever an extra on a page: it never counted for a page
-- being live, never gave a photo and never gave posts, so nothing else has to go with it.
DELETE FROM "social_accounts" WHERE "network" = 'x';--> statement-breakpoint
-- An entry that still waited for its code can never be confirmed now. Nobody but its owner ever saw it.
DELETE FROM "social_accounts" WHERE "confirmed_at" IS NULL;
