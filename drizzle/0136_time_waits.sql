CREATE TABLE "time_waits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" text NOT NULL,
	"host_id" text NOT NULL,
	"hours" jsonb NOT NULL,
	"time_zone" text NOT NULL,
	"length_minutes" integer NOT NULL,
	"known_starts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"looked_until" timestamp with time zone NOT NULL,
	"told_at" timestamp with time zone,
	"told_starts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"told_members_only" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "time_waits_not_self" CHECK ("time_waits"."customer_id" <> "time_waits"."host_id"),
	CONSTRAINT "time_waits_length" CHECK ("time_waits"."length_minutes" > 0)
);
--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "time_waits_off" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "time_waits" ADD CONSTRAINT "time_waits_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_waits" ADD CONSTRAINT "time_waits_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "time_waits_pair" ON "time_waits" USING btree ("customer_id","host_id");--> statement-breakpoint
CREATE INDEX "time_waits_host_idx" ON "time_waits" USING btree ("host_id");