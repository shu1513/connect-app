-- Plan 62, part 3 (decision 24): no person approves a host page any more. From now on a page goes live by itself
-- the moment its owner has passed the identity check (a real adult) and one social media account is confirmed
-- (approveIfReadyIn in src/lib/profiles/profiles.ts). This is the one-time step for the pages that are ready on
-- the day this is merged and would otherwise wait for a step that has already happened. It sends no email:
-- there are only test accounts today. Declined and suspended pages are not touched, and neither is a page whose
-- account is paused or closed (lifting the pause makes such a page live).
UPDATE "host_profiles" AS p
SET "status" = 'approved', "decided_by" = NULL, "decided_at" = now(), "decided_reason" = NULL, "updated_at" = now()
WHERE p."status" = 'pending'
  AND EXISTS (SELECT 1 FROM "identity_checks" c WHERE c."user_id" = p."user_id" AND c."status" = 'verified' AND c."adult" = true)
  AND EXISTS (SELECT 1 FROM "social_accounts" s WHERE s."user_id" = p."user_id" AND s."confirmed_at" IS NOT NULL)
  AND EXISTS (SELECT 1 FROM "user" u WHERE u."id" = p."user_id" AND u."paused_at" IS NULL AND u."closed_at" IS NULL);
