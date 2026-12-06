ALTER TABLE "bookings" ADD COLUMN "pay_after" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "card_funding" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "card_fingerprint" text;--> statement-breakpoint
ALTER TABLE "calls" ADD COLUMN "pay_after" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "pay_after" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "call_now_pay_after" boolean DEFAULT false NOT NULL;