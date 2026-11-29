CREATE TABLE "app_phones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"address" text NOT NULL,
	"platform" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"ended_how" text
);
--> statement-breakpoint
CREATE TABLE "phone_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"event_key" text NOT NULL,
	"alert" integer DEFAULT 1 NOT NULL,
	"variant" text,
	"about_id" text,
	"not_before" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lease_until" timestamp with time zone,
	"ticket_id" text,
	"receipt_after" timestamp with time zone,
	"taken_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app_phones" ADD CONSTRAINT "app_phones_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phone_notices" ADD CONSTRAINT "phone_notices_phone_id_app_phones_id_fk" FOREIGN KEY ("phone_id") REFERENCES "public"."app_phones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phone_notices" ADD CONSTRAINT "phone_notices_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "app_phones_open_address_uq" ON "app_phones" USING btree ("address") WHERE "app_phones"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "app_phones_user_idx" ON "app_phones" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "phone_notices_once_uq" ON "phone_notices" USING btree ("phone_id","event_key","alert");--> statement-breakpoint
CREATE INDEX "phone_notices_due_idx" ON "phone_notices" USING btree ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "phone_notices_receipt_idx" ON "phone_notices" USING btree ("status","receipt_after");