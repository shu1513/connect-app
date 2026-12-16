CREATE TABLE "time_proposal_stretches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proposal_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "time_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"proposed_by" text NOT NULL,
	"booking_id" uuid,
	"call_id" uuid,
	"length_minutes" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_how" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "kept_times" ADD COLUMN "proposal_id" uuid;--> statement-breakpoint
ALTER TABLE "time_proposal_stretches" ADD CONSTRAINT "time_proposal_stretches_proposal_id_time_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."time_proposals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_proposals" ADD CONSTRAINT "time_proposals_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_proposals" ADD CONSTRAINT "time_proposals_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_proposals" ADD CONSTRAINT "time_proposals_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_proposals" ADD CONSTRAINT "time_proposals_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "time_proposal_stretches_proposal_idx" ON "time_proposal_stretches" USING btree ("proposal_id");--> statement-breakpoint
CREATE INDEX "time_proposals_host_idx" ON "time_proposals" USING btree ("host_id");--> statement-breakpoint
CREATE INDEX "time_proposals_customer_idx" ON "time_proposals" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "time_proposals_call_idx" ON "time_proposals" USING btree ("call_id");--> statement-breakpoint
ALTER TABLE "kept_times" ADD CONSTRAINT "kept_times_proposal_id_time_proposals_id_fk" FOREIGN KEY ("proposal_id") REFERENCES "public"."time_proposals"("id") ON DELETE no action ON UPDATE no action;