ALTER TABLE "site_switches" ADD COLUMN "own_currency" text DEFAULT 'off' NOT NULL;--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "own_currency_hosts" text DEFAULT '' NOT NULL;