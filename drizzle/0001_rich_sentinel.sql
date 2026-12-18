CREATE TABLE "blocked_dates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blocked_dates_range_check" CHECK ("blocked_dates"."end_date" >= "blocked_dates"."start_date")
);
--> statement-breakpoint
CREATE INDEX "blocked_dates_range_idx" ON "blocked_dates" USING btree ("start_date","end_date");