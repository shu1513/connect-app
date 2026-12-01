-- Plan 62, part 3 (decision 24): no person approves a host page any more. From now on a page goes live by itself
-- the moment its owner has passed the identity check (a real adult) and one Instagram, YouTube or TikTok account
-- is confirmed automatically, with nobody at Connect looking ("confirmed_by" is empty; an account a person on staff
-- confirmed by reading its bio does not count) (approveIfReadyIn in src/lib/profiles/profiles.ts). This is the one-time step for the pages that are ready on
-- the day this is merged and would otherwise wait for a step that has already happened. It sends no email:
-- there are only test accounts today. Declined and suspended pages are not touched, and neither is a page whose
-- account is paused or closed (lifting the pause makes such a page live).
--
-- First, a decline is put back. Until today, a declined page that its host edited went back to "pending", for a
-- person to look again, and its reason was cleared. That person is gone: left as it is, such a page would be
-- approved below, or by its host's next proof. So a pending page whose latest decision in the admins' record is a
-- decline is declined again (its reason was cleared by the edit and is not known any more). From now on an edit
-- never changes where a page stands.
UPDATE "host_profiles" AS p
SET "status" = 'declined', "updated_at" = now()
WHERE p."status" = 'pending'
  AND (
    SELECT a."action" FROM "admin_actions" a
    WHERE a."target_user_id" = p."user_id" AND a."action" IN ('profile approved', 'profile declined', 'profile suspended')
    ORDER BY a."created_at" DESC LIMIT 1
  ) = 'profile declined';--> statement-breakpoint
UPDATE "host_profiles" AS p
SET "status" = 'approved', "decided_by" = NULL, "decided_at" = now(), "decided_reason" = NULL, "updated_at" = now()
WHERE p."status" = 'pending'
  AND EXISTS (SELECT 1 FROM "identity_checks" c WHERE c."user_id" = p."user_id" AND c."status" = 'verified' AND c."adult" = true)
  AND EXISTS (SELECT 1 FROM "social_accounts" s WHERE s."user_id" = p."user_id" AND s."confirmed_at" IS NOT NULL AND s."confirmed_by" IS NULL)
  AND EXISTS (SELECT 1 FROM "user" u WHERE u."id" = p."user_id" AND u."paused_at" IS NULL AND u."closed_at" IS NULL);
