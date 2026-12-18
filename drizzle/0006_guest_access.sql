CREATE TABLE "guest_throttle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bucket" text NOT NULL,
	"key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "day_pass_requests" ADD COLUMN "access_nonce" text;--> statement-breakpoint
ALTER TABLE "day_pass_requests" ADD COLUMN "access_token_hash" text;--> statement-breakpoint
ALTER TABLE "day_pass_requests" ADD COLUMN "access_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "access_nonce" text;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "access_token_hash" text;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "access_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "guest_notes_seen_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "guest_throttle_bucket_key_idx" ON "guest_throttle" USING btree ("bucket","key","created_at");--> statement-breakpoint
ALTER TABLE "day_pass_requests" ADD CONSTRAINT "day_pass_requests_access_token_hash_unique" UNIQUE("access_token_hash");--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_access_token_hash_unique" UNIQUE("access_token_hash");