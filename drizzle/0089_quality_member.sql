CREATE TABLE "quality_member_grades" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"call_id" uuid NOT NULL,
	"about" text NOT NULL,
	"grade" text NOT NULL,
	"score" real,
	"member_session" text NOT NULL,
	"seq" integer NOT NULL,
	"seen_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quality_member_grades_about" CHECK ("quality_member_grades"."about" in ('host', 'customer')),
	CONSTRAINT "quality_member_grades_grade" CHECK ("quality_member_grades"."grade" in ('excellent', 'good', 'poor', 'lost'))
);
--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "quality_member" text DEFAULT 'off' NOT NULL;--> statement-breakpoint
ALTER TABLE "quality_member_grades" ADD CONSTRAINT "quality_member_grades_call_id_calls_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."calls"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "quality_member_grades_once_uq" ON "quality_member_grades" USING btree ("call_id","about","member_session","seq");