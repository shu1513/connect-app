CREATE TABLE "check_in_people" (
	"check_in_id" uuid NOT NULL,
	"customer_id" text NOT NULL,
	CONSTRAINT "check_in_people_check_in_id_customer_id_pk" PRIMARY KEY("check_in_id","customer_id")
);
--> statement-breakpoint
ALTER TABLE "check_ins" ALTER COLUMN "customer_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "check_ins" ADD COLUMN "text" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "check_in_people" ADD CONSTRAINT "check_in_people_check_in_id_check_ins_id_fk" FOREIGN KEY ("check_in_id") REFERENCES "public"."check_ins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "check_in_people" ADD CONSTRAINT "check_in_people_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "check_in_people_customer_idx" ON "check_in_people" USING btree ("customer_id");--> statement-breakpoint
-- Every reminder of before keeps its number and its one person (plans/159-reminders-on-the-calendar.md, part 1).
INSERT INTO "check_in_people" ("check_in_id", "customer_id") SELECT "id", "customer_id" FROM "check_ins" WHERE "customer_id" IS NOT NULL;
