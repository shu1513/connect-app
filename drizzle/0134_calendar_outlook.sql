ALTER TABLE "calendar_connections" DROP CONSTRAINT "calendar_connections_service";--> statement-breakpoint
ALTER TABLE "calendar_connections" ADD COLUMN "key_used_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "calendar_connections" ADD CONSTRAINT "calendar_connections_service" CHECK ("calendar_connections"."service" in ('google', 'microsoft'));