CREATE TABLE "calendar_connect_tries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"state_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"returned_at" timestamp with time zone,
	"result" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar_connections" (
	"user_id" text PRIMARY KEY NOT NULL,
	"service" text NOT NULL,
	"calendar_id" text NOT NULL,
	"locked_key" text NOT NULL,
	"connected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stopped_at" timestamp with time zone,
	CONSTRAINT "calendar_connections_service" CHECK ("calendar_connections"."service" in ('google'))
);
--> statement-breakpoint
CREATE TABLE "calendar_entries" (
	"call_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"entry_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"written_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "calendar_entries_call_id_user_id_pk" PRIMARY KEY("call_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "calendar_connect_tries" ADD CONSTRAINT "calendar_connect_tries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_connections" ADD CONSTRAINT "calendar_connections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_entries" ADD CONSTRAINT "calendar_entries_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_entries" ADD CONSTRAINT "calendar_entries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "calendar_connect_tries_state_uq" ON "calendar_connect_tries" USING btree ("state_hash");--> statement-breakpoint
CREATE INDEX "calendar_connect_tries_user_idx" ON "calendar_connect_tries" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "calendar_entries_user_idx" ON "calendar_entries" USING btree ("user_id");