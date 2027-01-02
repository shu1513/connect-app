ALTER TABLE "earnings_set_asides" DROP CONSTRAINT "earnings_set_asides_id_refunds_id_fk";
--> statement-breakpoint
ALTER TABLE "host_debts" ALTER COLUMN "stripe_transfer_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "earnings_set_asides" ADD COLUMN "debt_id" uuid;--> statement-breakpoint
ALTER TABLE "host_debts" ADD COLUMN "to_earn_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "host_debts" ADD COLUMN "earned_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "earnings_set_asides" ADD CONSTRAINT "earnings_set_asides_debt_id_host_debts_id_fk" FOREIGN KEY ("debt_id") REFERENCES "public"."host_debts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "earnings_set_asides" ADD CONSTRAINT "earnings_set_asides_debt_id_unique" UNIQUE("debt_id");