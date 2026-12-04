ALTER TABLE "site_switches" ALTER COLUMN "quality_member" SET DEFAULT 'on';--> statement-breakpoint
-- The founder's decision of 3 December 2026: the hidden member is switched on by default. Until now the
-- switch was born "off" and nobody had a reason to set it, so a row that still says "off" is moved too.
-- (A row somebody set to "record" is left as it is.)
UPDATE "site_switches" SET "quality_member" = 'on' WHERE "quality_member" = 'off';
