ALTER TABLE "collections" ADD COLUMN "own_looked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_arrived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_came_back_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_came_back_why" text;--> statement-breakpoint
ALTER TABLE "collections" ADD COLUMN "own_tries" integer DEFAULT 0 NOT NULL;