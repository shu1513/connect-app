ALTER TABLE "payments" ADD COLUMN "host_currency" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "host_arrived_amount" integer;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "host_net_amount" integer;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "host_exchange_rate" text;