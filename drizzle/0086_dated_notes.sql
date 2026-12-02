CREATE TABLE "host_dated_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"day" text NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "host_dated_notes" ADD CONSTRAINT "host_dated_notes_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "host_dated_notes" ADD CONSTRAINT "host_dated_notes_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_dated_notes_host_day_idx" ON "host_dated_notes" USING btree ("host_id","day");--> statement-breakpoint
CREATE INDEX "host_dated_notes_customer_idx" ON "host_dated_notes" USING btree ("customer_id");