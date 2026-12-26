ALTER TABLE "refund_requests" ADD COLUMN "auto_notice_shown" integer;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD COLUMN "auto_notice_last_shown_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD COLUMN "auto_notice_put_away_at" timestamp with time zone;