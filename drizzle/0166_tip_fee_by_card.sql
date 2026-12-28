ALTER TABLE "contribution_payments" ADD COLUMN "fee_near_card_bps" integer;--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "tip_card_fee" boolean DEFAULT false NOT NULL;