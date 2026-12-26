ALTER TABLE "refunds" ALTER COLUMN "decided_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "money_decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "money_outcome" text;--> statement-breakpoint
-- Every report "Someone else took my call" from before this change keeps the handling it was made under, open ones
-- too: its money counts as decided, so the app never gives a call back by itself for a report it did not take in
-- under the new rules (the 24 hours). A hold that still waits is let go at the cut-off by the helper, as before, and
-- staff have their refund page. What is written is what stands: not charged where staff found "someone else", charged
-- where a charge of the call still stands, and otherwise nothing left to charge.
UPDATE "reports" SET "money_decided_at" = coalesce("closed_at", now()), "money_outcome" = CASE WHEN "admin_note" = 'Someone else took this call.' THEN 'not_charged' WHEN EXISTS (SELECT 1 FROM "payments" p WHERE p."call_id"::text = "reports"."context_id" AND coalesce(p."charged_cents", 0) > p."refunded_cents") THEN 'charged' ELSE 'nothing_left' END WHERE "reason" = 'stand_in' AND "context" = 'call';--> statement-breakpoint
-- A part of a call that is paid for afterwards and has no hold, still marked for one of those old reports: only
-- staff's two buttons could decide it, and they are gone. The mark comes off, so it is charged as usual by the helper.
UPDATE "payments" SET "needs_review" = false, "review_reason" = NULL WHERE "status" = 'awaiting_payment' AND "pay_after" AND "needs_review" AND "review_reason" LIKE 'A customer reported that someone else took this call (R-%';--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_money_shape" CHECK (("reports"."money_decided_at" is null) = ("reports"."money_outcome" is null));--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_money_outcome" CHECK ("reports"."money_outcome" in ('not_charged', 'charged', 'nothing_left', 'with_bank', 'by_hand'));