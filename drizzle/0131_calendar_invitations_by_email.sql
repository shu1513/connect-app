ALTER TABLE "email_outbox" ADD COLUMN "calendar_file" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "calendar_emails" boolean DEFAULT true NOT NULL;