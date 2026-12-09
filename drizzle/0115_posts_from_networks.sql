CREATE TABLE "network_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"network" text NOT NULL,
	"item_key" text NOT NULL,
	"words" text NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"state" text DEFAULT 'shown' NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "network_posts_state" CHECK ("network_posts"."state" in ('shown', 'hidden', 'held'))
);
--> statement-breakpoint
CREATE TABLE "post_refusals" (
	"network" text NOT NULL,
	"item_key" text NOT NULL,
	"by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_refusals_network_item_key_pk" PRIMARY KEY("network","item_key")
);
--> statement-breakpoint
CREATE TABLE "post_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"network" text NOT NULL,
	"account_key" text NOT NULL,
	"name_key" text NOT NULL,
	"is_on" boolean DEFAULT true NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"looked_at" timestamp with time zone,
	"next_look_at" timestamp with time zone DEFAULT now() NOT NULL,
	"failing_since" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "posts_networks" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "network_posts" ADD CONSTRAINT "network_posts_source_id_post_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."post_sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "network_posts" ADD CONSTRAINT "network_posts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_sources" ADD CONSTRAINT "post_sources_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "network_posts_item_uq" ON "network_posts" USING btree ("network","item_key");--> statement-breakpoint
CREATE INDEX "network_posts_host_idx" ON "network_posts" USING btree ("user_id","published_at");--> statement-breakpoint
CREATE INDEX "network_posts_source_idx" ON "network_posts" USING btree ("source_id");--> statement-breakpoint
CREATE UNIQUE INDEX "post_sources_user_network_uq" ON "post_sources" USING btree ("user_id","network");--> statement-breakpoint
CREATE UNIQUE INDEX "post_sources_account_uq" ON "post_sources" USING btree ("network","account_key");--> statement-breakpoint
CREATE INDEX "post_sources_due_idx" ON "post_sources" USING btree ("next_look_at");