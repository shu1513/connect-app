ALTER TABLE "bookings" ADD COLUMN "now_period" uuid;--> statement-breakpoint
ALTER TABLE "host_calendars" ADD COLUMN "available_period" uuid;--> statement-breakpoint
ALTER TABLE "host_calendars" ADD COLUMN "available_place" text;