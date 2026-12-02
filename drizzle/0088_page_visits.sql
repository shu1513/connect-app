CREATE TABLE "page_visit_days" (
	"host_id" text NOT NULL,
	"day" text NOT NULL,
	"visits" integer NOT NULL,
	CONSTRAINT "page_visit_days_host_id_day_pk" PRIMARY KEY("host_id","day"),
	CONSTRAINT "page_visit_days_day" CHECK ("page_visit_days"."day" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
);
--> statement-breakpoint
CREATE TABLE "page_visit_marks" (
	"mark" text PRIMARY KEY NOT NULL,
	"day" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "page_visits_on_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "page_visit_days" ADD CONSTRAINT "page_visit_days_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "page_visit_marks_day_idx" ON "page_visit_marks" USING btree ("day");