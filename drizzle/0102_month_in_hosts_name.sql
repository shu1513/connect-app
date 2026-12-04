ALTER TABLE "payments" DROP CONSTRAINT "payments_kind_shape";--> statement-breakpoint
ALTER TABLE "membership_months" ADD COLUMN "seller_country" text;--> statement-breakpoint
ALTER TABLE "membership_months" ADD COLUMN "fee_near_card_bps" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "payments_own_month_uq" ON "payments" USING btree ("month_id") WHERE "payments"."kind" = 'member_month';--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_kind_shape" CHECK (("payments"."kind" = 'card' and "payments"."call_id" is not null and "payments"."month_id" is null and "payments"."contribution_payment_id" is null)
        or ("payments"."kind" = 'member_call' and "payments"."call_id" is not null and "payments"."month_id" is not null and "payments"."contribution_payment_id" is null)
        or ("payments"."kind" = 'member_expired' and "payments"."call_id" is null and "payments"."month_id" is not null and "payments"."contribution_payment_id" is null)
        or ("payments"."kind" = 'member_month' and "payments"."call_id" is null and "payments"."month_id" is not null and "payments"."contribution_payment_id" is null and "payments"."extension_id" is null
          and "payments"."seller_country" is not null and "payments"."status" = 'charged' and "payments"."charged_cents" is not null and "payments"."charged_cents" = "payments"."booked_cents"
          and "payments"."original_fee_cents" is not null and "payments"."original_host_share_cents" is not null and "payments"."original_fee_cents" + "payments"."original_host_share_cents" = "payments"."charged_cents")
        or ("payments"."kind" = 'contribution' and "payments"."call_id" is null and "payments"."month_id" is null and "payments"."extension_id" is null and "payments"."contribution_payment_id" is not null
          and "payments"."stripe_payment_intent_id" is null and "payments"."price_per_15_cents" = 0 and "payments"."covers_from" = "payments"."covers_until"
          and "payments"."status" = 'charged' and "payments"."charged_cents" is not null and "payments"."charged_cents" = "payments"."booked_cents" and "payments"."charged_at" is not null
          and "payments"."covers_from" = "payments"."charged_at" and "payments"."original_fee_cents" is not null and "payments"."original_host_share_cents" is not null
          and "payments"."original_fee_cents" + "payments"."original_host_share_cents" = "payments"."charged_cents" and "payments"."stripe_charge_id" is not null));