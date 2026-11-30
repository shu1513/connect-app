CREATE TABLE "owed_by_hand" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" text NOT NULL,
	"reason" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"payment_id" uuid,
	"debt_id" uuid,
	"refund_id" uuid,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by" text,
	"closed_note" text,
	CONSTRAINT "owed_by_hand_reason" CHECK ("owed_by_hand"."reason" in ('taken_on_top', 'fell_away', 'share_not_sent', 'taken_too_much', 'refund_failed', 'objection_in_time')),
	CONSTRAINT "owed_by_hand_amount" CHECK ("owed_by_hand"."amount_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "owed_by_hand" ADD CONSTRAINT "owed_by_hand_person_id_user_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owed_by_hand" ADD CONSTRAINT "owed_by_hand_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owed_by_hand" ADD CONSTRAINT "owed_by_hand_debt_id_host_debts_id_fk" FOREIGN KEY ("debt_id") REFERENCES "public"."host_debts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owed_by_hand" ADD CONSTRAINT "owed_by_hand_refund_id_refunds_id_fk" FOREIGN KEY ("refund_id") REFERENCES "public"."refunds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owed_by_hand" ADD CONSTRAINT "owed_by_hand_closed_by_user_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "owed_by_hand_key_uq" ON "owed_by_hand" USING btree ("key");--> statement-breakpoint
CREATE INDEX "owed_by_hand_open_idx" ON "owed_by_hand" USING btree ("person_id") WHERE "owed_by_hand"."closed_at" is null;