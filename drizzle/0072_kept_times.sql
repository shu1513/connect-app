CREATE TABLE "kept_times" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"length_minutes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_how" text
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "kept_time_id" uuid;--> statement-breakpoint
ALTER TABLE "kept_times" ADD CONSTRAINT "kept_times_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kept_times" ADD CONSTRAINT "kept_times_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kept_times_host_idx" ON "kept_times" USING btree ("host_id");--> statement-breakpoint
CREATE INDEX "kept_times_customer_idx" ON "kept_times" USING btree ("customer_id");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_kept_time_id_kept_times_id_fk" FOREIGN KEY ("kept_time_id") REFERENCES "public"."kept_times"("id") ON DELETE no action ON UPDATE no action;