ALTER TABLE "collections" ADD COLUMN "stripe_payout_id" text;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_amount" integer;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_currency" text;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_fee_amount" integer;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_sending_until" timestamp with time zone;