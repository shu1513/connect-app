ALTER TABLE "social_accounts" ADD COLUMN "has_public_video" boolean;--> statement-breakpoint
ALTER TABLE "social_accounts" ADD COLUMN "public_video_look_at" timestamp with time zone;