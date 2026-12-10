ALTER TABLE "site_switches" ALTER COLUMN "posts_networks" SET DEFAULT 'youtube';--> statement-breakpoint
-- The founder's decision of 9 December 2026: a host's new YouTube videos are shown as posts. Until now the
-- switch was born empty and only the founder's page could fill it, so a row that names no network is moved too.
UPDATE "site_switches" SET "posts_networks" = 'youtube' WHERE "posts_networks" = '';
