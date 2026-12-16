ALTER TABLE "membership_agreements" DROP CONSTRAINT "membership_agreements_kind";--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "more_offer_id" uuid;--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "more_offer_month_id" uuid;--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "more_offer_minutes" integer;--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "more_offered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "membership_agreements" ADD CONSTRAINT "membership_agreements_kind" CHECK ("membership_agreements"."kind" in ('joined', 'resumed', 'less_time', 'more_time', 'price_lowered'));--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_one_offer" CHECK ("memberships"."offer_id" is null or "memberships"."more_offer_id" is null);