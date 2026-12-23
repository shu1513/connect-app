CREATE TABLE "follow_up_hidden" (
	"host_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"hidden_at" timestamp with time zone NOT NULL,
	CONSTRAINT "follow_up_hidden_host_id_customer_id_pk" PRIMARY KEY("host_id","customer_id"),
	CONSTRAINT "follow_up_hidden_two_people" CHECK ("follow_up_hidden"."host_id" <> "follow_up_hidden"."customer_id")
);
--> statement-breakpoint
ALTER TABLE "follow_up_hidden" ADD CONSTRAINT "follow_up_hidden_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_up_hidden" ADD CONSTRAINT "follow_up_hidden_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "follow_up_hidden_customer_idx" ON "follow_up_hidden" USING btree ("customer_id");