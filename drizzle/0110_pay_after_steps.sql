ALTER TABLE "call_extensions" ADD COLUMN "kind" text DEFAULT 'asked' NOT NULL;--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "pay_after_stop" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "unpaid_at" timestamp with time zone;