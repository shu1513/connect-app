ALTER TABLE "site_switches" ADD COLUMN "open_languages" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "language" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "language_chosen" boolean DEFAULT false NOT NULL;