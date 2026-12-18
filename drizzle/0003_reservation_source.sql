CREATE TYPE "public"."reservation_source" AS ENUM('web', 'phone', 'walk_in');--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "source" "reservation_source" DEFAULT 'web' NOT NULL;