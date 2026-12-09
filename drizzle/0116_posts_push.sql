ALTER TABLE "post_sources" ADD COLUMN "push_asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "post_sources" ADD COLUMN "push_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "post_sources" ADD COLUMN "hinted" text[] DEFAULT '{}'::text[] NOT NULL;