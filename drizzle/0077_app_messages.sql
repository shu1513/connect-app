ALTER TABLE "site_switches" ADD COLUMN "app_conversations" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "message_alerts" boolean DEFAULT true NOT NULL;