CREATE TABLE "day_hours" (
	"host_id" text NOT NULL,
	"day" date NOT NULL,
	"hours" jsonb NOT NULL,
	CONSTRAINT "day_hours_host_id_day_pk" PRIMARY KEY("host_id","day")
);
--> statement-breakpoint
ALTER TABLE "day_hours" ADD CONSTRAINT "day_hours_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;