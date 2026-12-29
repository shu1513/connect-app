ALTER TABLE "site_switches" ALTER COLUMN "own_currency" SET DEFAULT 'everyone';--> statement-breakpoint
-- The founder, 28 December 2026: "it shouldn't be off, it should be on by default". A row that was saved before this
-- day holds "off" only because the column started there (nobody had opened or closed it on purpose: there is no host
-- yet), so it is opened too. From here on "off" is the founder's own closing, on his settings page.
UPDATE "site_switches" SET "own_currency" = 'everyone' WHERE "own_currency" <> 'everyone';
