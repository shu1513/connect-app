ALTER TABLE "bookings" ADD COLUMN "part_month_id" uuid;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "member_minutes" integer;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "member_cents" integer;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_part_month_id_membership_months_id_fk" FOREIGN KEY ("part_month_id") REFERENCES "public"."membership_months"("id") ON DELETE no action ON UPDATE no action;