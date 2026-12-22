CREATE TABLE "not_lately_hidden" (
	"host_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"hidden_at" timestamp with time zone NOT NULL,
	CONSTRAINT "not_lately_hidden_host_id_customer_id_pk" PRIMARY KEY("host_id","customer_id"),
	CONSTRAINT "not_lately_hidden_two_people" CHECK ("not_lately_hidden"."host_id" <> "not_lately_hidden"."customer_id")
);
--> statement-breakpoint
ALTER TABLE "not_lately_hidden" ADD CONSTRAINT "not_lately_hidden_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "not_lately_hidden" ADD CONSTRAINT "not_lately_hidden_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "not_lately_hidden_customer_idx" ON "not_lately_hidden" USING btree ("customer_id");