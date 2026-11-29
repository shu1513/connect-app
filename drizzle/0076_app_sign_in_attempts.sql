CREATE TABLE "app_sign_in_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"session_id" text NOT NULL,
	"network" text NOT NULL,
	"purpose" text NOT NULL,
	"state_hash" text NOT NULL,
	"secret_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"returned_at" timestamp with time zone,
	"found" jsonb,
	"ticket_hash" text,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app_sign_in_attempts" ADD CONSTRAINT "app_sign_in_attempts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "app_sign_in_attempts_state_uq" ON "app_sign_in_attempts" USING btree ("state_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "app_sign_in_attempts_ticket_uq" ON "app_sign_in_attempts" USING btree ("ticket_hash");--> statement-breakpoint
CREATE INDEX "app_sign_in_attempts_user_idx" ON "app_sign_in_attempts" USING btree ("user_id");