ALTER TABLE "site_switches" ADD COLUMN "post_results" boolean DEFAULT true NOT NULL;--> statement-breakpoint
CREATE TABLE "post_presses" (
	"customer_id" text NOT NULL,
	"host_id" text NOT NULL,
	"post_id" uuid NOT NULL,
	"text" boolean NOT NULL,
	"pressed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "post_presses_customer_id_host_id_pk" PRIMARY KEY("customer_id","host_id")
);
--> statement-breakpoint
ALTER TABLE "network_posts" ADD COLUMN "result_views" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "network_posts" ADD COLUMN "result_opens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "network_posts" ADD COLUMN "result_requests" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "network_posts" ADD COLUMN "result_new_requests" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "text_posts" ADD COLUMN "result_views" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "text_posts" ADD COLUMN "result_opens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "text_posts" ADD COLUMN "result_requests" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "text_posts" ADD COLUMN "result_new_requests" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "post_presses" ADD CONSTRAINT "post_presses_customer_id_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_presses" ADD CONSTRAINT "post_presses_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "post_presses_pressed_idx" ON "post_presses" USING btree ("pressed_at");