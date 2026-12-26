ALTER TABLE "refunds" ALTER COLUMN "decided_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "money_decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "money_outcome" text;--> statement-breakpoint
UPDATE "reports" SET "money_decided_at" = coalesce("closed_at", now()), "money_outcome" = CASE WHEN "admin_note" = 'Someone else took this call.' THEN 'not_charged' ELSE 'charged' END WHERE "reason" = 'stand_in' AND "status" = 'closed';--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_money_shape" CHECK (("reports"."money_decided_at" is null) = ("reports"."money_outcome" is null));--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_money_outcome" CHECK ("reports"."money_outcome" in ('not_charged', 'charged', 'nothing_left', 'with_bank'));