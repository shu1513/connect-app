CREATE TABLE "host_price_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host_id" text NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	"was_per_15_cents" integer NOT NULL,
	"now_per_15_cents" integer NOT NULL,
	"length_minutes" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "post_request_days" (
	"host_id" text NOT NULL,
	"day" text NOT NULL,
	"time_zone" text NOT NULL,
	"requests" integer NOT NULL,
	CONSTRAINT "post_request_days_host_id_day_pk" PRIMARY KEY("host_id","day"),
	CONSTRAINT "post_request_days_day" CHECK ("post_request_days"."day" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
ALTER TABLE "host_price_changes" ADD CONSTRAINT "host_price_changes_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_request_days" ADD CONSTRAINT "post_request_days_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_price_changes_host_idx" ON "host_price_changes" USING btree ("host_id","changed_at");