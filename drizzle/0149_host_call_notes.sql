CREATE TABLE "host_call_notes" (
	"host_id" text NOT NULL,
	"call_id" uuid NOT NULL,
	"text" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "host_call_notes_host_id_call_id_pk" PRIMARY KEY("host_id","call_id")
);
--> statement-breakpoint
ALTER TABLE "host_call_notes" ADD CONSTRAINT "host_call_notes_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "host_call_notes" ADD CONSTRAINT "host_call_notes_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "host_call_notes_call_idx" ON "host_call_notes" USING btree ("call_id");