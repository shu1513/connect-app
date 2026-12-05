ALTER TABLE "contribution_payments" ADD COLUMN "seller_account_id" text;--> statement-breakpoint
ALTER TABLE "membership_months" ADD COLUMN "seller_account_id" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "seller_account_id" text;--> statement-breakpoint
-- Payments made before this column existed: the account each was made into is the account its host is linked to.
-- (Until part 3 of plan 83 no host with money could leave an account in one of the six countries.)
UPDATE "membership_months" AS m SET "seller_account_id" = s."stripe_account_id" FROM "memberships" AS ms JOIN "host_settings" AS s ON s."user_id" = ms."host_id" WHERE ms."id" = m."membership_id" AND m."seller_country" IS NOT NULL;--> statement-breakpoint
UPDATE "contribution_payments" AS p SET "seller_account_id" = s."stripe_account_id" FROM "contributions" AS c JOIN "host_settings" AS s ON s."user_id" = c."host_id" WHERE c."id" = p."contribution_id" AND p."seller_country" IS NOT NULL;--> statement-breakpoint
UPDATE "payments" AS p SET "seller_account_id" = s."stripe_account_id" FROM "calls" AS c JOIN "host_settings" AS s ON s."user_id" = c."host_id" WHERE c."id" = p."call_id" AND p."seller_country" IS NOT NULL;--> statement-breakpoint
UPDATE "payments" AS p SET "seller_account_id" = m."seller_account_id" FROM "membership_months" AS m WHERE m."id" = p."month_id" AND p."seller_country" IS NOT NULL AND p."seller_account_id" IS NULL;--> statement-breakpoint
UPDATE "payments" AS p SET "seller_account_id" = cp."seller_account_id" FROM "contribution_payments" AS cp WHERE cp."id" = p."contribution_payment_id" AND p."seller_country" IS NOT NULL AND p."seller_account_id" IS NULL;