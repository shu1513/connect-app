ALTER TABLE "refund_requests" ADD COLUMN "kept_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD COLUMN "kept_by" text;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "kept_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "kept_by" text;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_kept_by_user_id_fk" FOREIGN KEY ("kept_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_kept_by_user_id_fk" FOREIGN KEY ("kept_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_requests" ADD CONSTRAINT "refund_requests_kept_shape" CHECK (("refund_requests"."kept_since" is null) = ("refund_requests"."kept_by" is null));--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_kept_shape" CHECK (("reports"."kept_since" is null) = ("reports"."kept_by" is null));