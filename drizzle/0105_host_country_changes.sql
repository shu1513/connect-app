CREATE TABLE "host_country_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"from_country" text NOT NULL,
	"to_country" text NOT NULL,
	"from_account_id" text,
	"from_account_closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "host_country_changes" ADD CONSTRAINT "host_country_changes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_country_changes_user_idx" ON "host_country_changes" USING btree ("user_id");