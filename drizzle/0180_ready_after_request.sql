-- plans/209-paid-automatically-every-week.md, part A2 (decision 9). A call with a refund request is ready once the
-- host has answered: 24 hours after the call's end, never before the charge was recorded. Until now such a call
-- waited 2 days after its end, and that date was written into the payment (when the charge was recorded, or when
-- the customer asked). A collection reads the stored date, so it is set again here for every share not yet sent
-- whose call has a request. Only ever to an earlier moment, and only for such calls. Holds are not dates: a request
-- that is open, and an answer still being carried out, keep the money back as before.
UPDATE "payments" SET "transfer_due_at" = GREATEST("calls"."ends_at" + interval '24 hours', "payments"."charged_at")
FROM "calls"
WHERE "calls"."id" = "payments"."call_id"
  AND "payments"."status" = 'charged'
  AND "payments"."transfer_status" IN ('not_due', 'due')
  AND "payments"."charged_at" IS NOT NULL
  AND "payments"."transfer_due_at" > GREATEST("calls"."ends_at" + interval '24 hours', "payments"."charged_at")
  AND EXISTS (SELECT 1 FROM "refund_requests" WHERE "refund_requests"."call_id" = "calls"."id");
