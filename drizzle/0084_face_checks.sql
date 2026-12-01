CREATE TABLE "face_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"call_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "face_checks_outcome" CHECK ("face_checks"."outcome" in ('passed', 'failed', 'by_eye'))
);
--> statement-breakpoint
ALTER TABLE "agreement_acceptances" DROP CONSTRAINT "agreement_acceptances_occasion";--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "face_check_off" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "face_checks" ADD CONSTRAINT "face_checks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "face_checks" ADD CONSTRAINT "face_checks_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "face_checks_call_idx" ON "face_checks" USING btree ("call_id","user_id");--> statement-breakpoint
ALTER TABLE "agreement_acceptances" ADD CONSTRAINT "agreement_acceptances_occasion" CHECK ("agreement_acceptances"."occasion" in ('sign_up', 'new_version', 'host_application', 'host_new_version', 'identity_check', 'face_check'));