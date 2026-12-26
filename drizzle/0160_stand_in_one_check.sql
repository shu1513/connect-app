ALTER TABLE "app_sign_in_attempts" ADD COLUMN "new_id_asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "app_sign_in_attempts" ADD COLUMN "new_id_by_eye_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "passed_check" text;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_passed_check" CHECK ("reports"."passed_check" in ('face', 'id'));