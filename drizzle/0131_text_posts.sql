CREATE TABLE "text_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"words" text NOT NULL,
	"state" text DEFAULT 'shown' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"decided_note" text,
	CONSTRAINT "text_posts_state" CHECK ("text_posts"."state" in ('shown', 'waiting', 'withdrawn', 'cleared', 'taken_down'))
);
--> statement-breakpoint
ALTER TABLE "host_profiles" ADD COLUMN "text_posts_stopped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "site_switches" ADD COLUMN "text_posts" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "text_posts" ADD CONSTRAINT "text_posts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "text_posts" ADD CONSTRAINT "text_posts_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "text_posts_host_idx" ON "text_posts" USING btree ("user_id","created_at");