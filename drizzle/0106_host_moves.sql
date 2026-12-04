CREATE TABLE "host_moves" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"from_country" text NOT NULL,
	"to_country" text NOT NULL,
	"account_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"outcome" text,
	"ended_at" timestamp with time zone,
	"account_closed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "host_country_changes" ADD COLUMN "from_account_kept" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "host_moves" ADD CONSTRAINT "host_moves_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "host_moves_one_open_uq" ON "host_moves" USING btree ("user_id") WHERE "host_moves"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "host_moves_user_idx" ON "host_moves" USING btree ("user_id");