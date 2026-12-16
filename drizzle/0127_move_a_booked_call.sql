ALTER TABLE "bookings" ADD COLUMN "moves" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "time_proposals" ADD COLUMN "moved_from" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "time_proposals" ADD COLUMN "moved_to" timestamp with time zone;