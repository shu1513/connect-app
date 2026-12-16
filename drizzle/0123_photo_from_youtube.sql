ALTER TABLE "host_photo_tries" DROP CONSTRAINT "host_photo_tries_network";--> statement-breakpoint
ALTER TABLE "host_photos" DROP CONSTRAINT "host_photos_network";--> statement-breakpoint
ALTER TABLE "host_photo_tries" ADD CONSTRAINT "host_photo_tries_network" CHECK ("host_photo_tries"."network" in ('instagram', 'tiktok', 'youtube', 'upload'));--> statement-breakpoint
ALTER TABLE "host_photos" ADD CONSTRAINT "host_photos_network" CHECK ("host_photos"."network" in ('instagram', 'tiktok', 'youtube', 'upload'));