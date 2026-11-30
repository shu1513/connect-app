ALTER TABLE "site_switches" ADD COLUMN "account_deletion" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "deleted_by_owner_at" timestamp with time zone;