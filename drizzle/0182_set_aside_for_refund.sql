CREATE TABLE "earnings_set_asides" (
	"id" uuid PRIMARY KEY NOT NULL,
	"host_id" text NOT NULL,
	"place" text NOT NULL,
	"currency" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"status" text DEFAULT 'set_aside' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"let_go_at" timestamp with time zone,
	CONSTRAINT "earnings_set_asides_amount" CHECK ("earnings_set_asides"."amount_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "set_aside_takes" (
	"set_aside_id" uuid NOT NULL,
	"operation_id" uuid NOT NULL,
	"collection_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "set_aside_takes_set_aside_id_operation_id_pk" PRIMARY KEY("set_aside_id","operation_id"),
	CONSTRAINT "set_aside_takes_cents" CHECK ("set_aside_takes"."cents" > 0)
);
--> statement-breakpoint
ALTER TABLE "collection_items" ADD COLUMN "refund_carried_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "refund_carried_cents" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "refunds" ADD COLUMN "from_earnings" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "earnings_set_asides" ADD CONSTRAINT "earnings_set_asides_id_refunds_id_fk" FOREIGN KEY ("id") REFERENCES "public"."refunds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "earnings_set_asides" ADD CONSTRAINT "earnings_set_asides_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "set_aside_takes" ADD CONSTRAINT "set_aside_takes_set_aside_id_earnings_set_asides_id_fk" FOREIGN KEY ("set_aside_id") REFERENCES "public"."earnings_set_asides"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "set_aside_takes" ADD CONSTRAINT "set_aside_takes_operation_id_money_operations_id_fk" FOREIGN KEY ("operation_id") REFERENCES "public"."money_operations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "set_aside_takes" ADD CONSTRAINT "set_aside_takes_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "set_aside_takes" ADD CONSTRAINT "set_aside_takes_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "earnings_set_asides_host_idx" ON "earnings_set_asides" USING btree ("host_id","status");--> statement-breakpoint
CREATE INDEX "set_aside_takes_operation_idx" ON "set_aside_takes" USING btree ("operation_id");--> statement-breakpoint
CREATE INDEX "set_aside_takes_collection_idx" ON "set_aside_takes" USING btree ("collection_id");