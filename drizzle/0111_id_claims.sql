CREATE TABLE "id_claims" (
	"mark" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kept_reason" text,
	"kept_at" timestamp with time zone,
	"kept_until" timestamp with time zone,
	CONSTRAINT "id_claims_kept_reason" CHECK ("id_claims"."kept_reason" is null or "id_claims"."kept_reason" in ('paused', 'owes', 'report')),
	CONSTRAINT "id_claims_kept_shape" CHECK (("id_claims"."kept_reason" is null) = ("id_claims"."kept_at" is null) and ("id_claims"."kept_until" is not null) = ("id_claims"."kept_reason" is not distinct from 'paused'))
);
--> statement-breakpoint
ALTER TABLE "identity_checks" ADD COLUMN "id_mark" text;--> statement-breakpoint
ALTER TABLE "id_claims" ADD CONSTRAINT "id_claims_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "id_claims_user_idx" ON "id_claims" USING btree ("user_id");