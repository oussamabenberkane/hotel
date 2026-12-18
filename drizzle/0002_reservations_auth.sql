-- Prompt 02: auth, inventory, reservations (renamed from booking_requests), day passes, settings.
-- Hand-written: Drizzle cannot express the table rename, the data backfill or the
-- EXCLUDE constraint. The matching schema snapshot is meta/0002_snapshot.json.
-- btree_gist ships with Postgres contrib and is available on Neon.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint

CREATE TYPE "public"."user_role" AS ENUM('owner', 'receptionist');--> statement-breakpoint
CREATE TYPE "public"."day_pass_status" AS ENUM('pending', 'confirmed', 'declined', 'cancelled', 'used');--> statement-breakpoint
CREATE TYPE "public"."room_status" AS ENUM('available', 'occupied', 'cleaning', 'maintenance');--> statement-breakpoint
CREATE TYPE "public"."reservation_status" AS ENUM('pending', 'confirmed', 'declined', 'cancelled', 'checked_in', 'checked_out', 'no_show');--> statement-breakpoint

-- Better Auth ---------------------------------------------------------------
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"role" "user_role" DEFAULT 'receptionist' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "rate_limit_key_unique" UNIQUE("key")
);--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint

-- Inventory -----------------------------------------------------------------
CREATE TABLE "room_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"max_guests" integer NOT NULL,
	"base_price_dzd" integer NOT NULL,
	"amenities" text[] DEFAULT '{}'::text[] NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_types_slug_unique" UNIQUE("slug"),
	CONSTRAINT "room_types_max_guests_check" CHECK ("room_types"."max_guests" > 0),
	CONSTRAINT "room_types_price_check" CHECK ("room_types"."base_price_dzd" >= 0)
);--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_type_id" uuid NOT NULL,
	"number" text NOT NULL,
	"floor" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"status" "room_status" DEFAULT 'available' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rooms_number_unique" UNIQUE("number")
);--> statement-breakpoint
ALTER TABLE "rooms" ADD CONSTRAINT "rooms_room_type_id_room_types_id_fk" FOREIGN KEY ("room_type_id") REFERENCES "public"."room_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rooms_room_type_idx" ON "rooms" USING btree ("room_type_id");--> statement-breakpoint

-- Reference counters --------------------------------------------------------
CREATE TABLE "reference_counters" (
	"kind" text NOT NULL,
	"year" integer NOT NULL,
	"last_value" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "reference_counters_kind_year_pk" PRIMARY KEY("kind","year")
);--> statement-breakpoint

-- booking_requests -> reservations (rows preserved) -------------------------
ALTER TABLE "booking_requests" RENAME TO "reservations";--> statement-breakpoint
ALTER INDEX "booking_requests_ip_hash_created_at_idx" RENAME TO "reservations_ip_hash_created_at_idx";--> statement-breakpoint
ALTER TABLE "reservations" RENAME CONSTRAINT "booking_requests_pkey" TO "reservations_pkey";--> statement-breakpoint

-- Old status enum -> new one (cast through text).
ALTER TABLE "reservations" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "reservations" ALTER COLUMN "status" TYPE "reservation_status" USING "status"::text::"reservation_status";--> statement-breakpoint
ALTER TABLE "reservations" ALTER COLUMN "status" SET DEFAULT 'pending';--> statement-breakpoint
DROP TYPE "public"."booking_status";--> statement-breakpoint

ALTER TABLE "reservations" ADD COLUMN "reference" text;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "room_type_id" uuid;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "rooms_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "quoted_total_dzd" integer;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "internal_notes" text;--> statement-breakpoint
ALTER TABLE "reservations" ADD COLUMN "handled_by" text;--> statement-breakpoint
UPDATE "reservations" SET "updated_at" = "created_at";--> statement-breakpoint

-- Map the old free-text room_type to room_type_id. The four slugs of the
-- original landing are created here only when old rows reference them; the
-- seed (npm run db:seed) never overwrites existing room types.
INSERT INTO "room_types" ("slug", "name", "description", "max_guests", "base_price_dzd", "amenities", "sort_order")
SELECT v.slug, v.name, v.description, v.max_guests, v.price, v.amenities, v.sort_order
FROM (VALUES
	('classique', 'Chambre Classique', 'Lumineuse et calme, avec lit double, climatisation et salle d’eau privative.', 2, 12000, ARRAY['Lit double','Climatisation','Wi-Fi'], 1),
	('vue-mer', 'Chambre Vue mer', 'Un balcon face à la baie pour le petit-déjeuner les yeux sur l’horizon.', 3, 16500, ARRAY['Balcon','Vue sur la baie','Climatisation'], 2),
	('familiale', 'Chambre Familiale', 'Deux espaces de couchage et plus de place pour les valises, les bouées et les enfants.', 4, 21000, ARRAY['2 espaces couchage','Coin salon','Climatisation'], 3),
	('suite', 'Suite Terrasse', 'Salon séparé et grande terrasse, à quelques pas des bassins du parc.', 4, 29000, ARRAY['Salon séparé','Grande terrasse','Accès direct au parc'], 4)
) AS v(slug, name, description, max_guests, price, amenities, sort_order)
WHERE EXISTS (SELECT 1 FROM "reservations" r WHERE r."room_type" = v.slug)
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
UPDATE "reservations" r SET "room_type_id" = rt."id" FROM "room_types" rt WHERE r."room_type" = rt."slug";--> statement-breakpoint
-- Anything that did not map is kept in the message rather than lost.
UPDATE "reservations" SET "message" = concat_ws(E'\n', "message", '[Type de chambre demandé : ' || "room_type" || ']')
WHERE "room_type" IS NOT NULL AND "room_type_id" IS NULL;--> statement-breakpoint
ALTER TABLE "reservations" DROP COLUMN "room_type";--> statement-breakpoint

-- References AQH-YYYY-NNNN for existing rows (year in Africa/Algiers), then seed the counters.
WITH numbered AS (
	SELECT "id",
		extract(year FROM "created_at" AT TIME ZONE 'Africa/Algiers')::int AS y,
		row_number() OVER (
			PARTITION BY extract(year FROM "created_at" AT TIME ZONE 'Africa/Algiers')
			ORDER BY "created_at", "id"
		) AS n
	FROM "reservations"
)
UPDATE "reservations" r SET "reference" = 'AQH-' || numbered.y || '-' || lpad(numbered.n::text, 4, '0')
FROM numbered WHERE r."id" = numbered."id";--> statement-breakpoint
INSERT INTO "reference_counters" ("kind", "year", "last_value")
SELECT 'AQH', extract(year FROM "created_at" AT TIME ZONE 'Africa/Algiers')::int, count(*)
FROM "reservations" GROUP BY 2;--> statement-breakpoint

ALTER TABLE "reservations" ALTER COLUMN "reference" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_reference_unique" UNIQUE("reference");--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_dates_check" CHECK ("reservations"."check_out" > "reservations"."check_in");--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_rooms_count_check" CHECK ("reservations"."rooms_count" >= 1);--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_quote_check" CHECK ("reservations"."quoted_total_dzd" is null or "reservations"."quoted_total_dzd" >= 0);--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_room_type_id_room_types_id_fk" FOREIGN KEY ("room_type_id") REFERENCES "public"."room_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_handled_by_user_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservations_status_check_in_idx" ON "reservations" USING btree ("status","check_in");--> statement-breakpoint
CREATE INDEX "reservations_room_type_idx" ON "reservations" USING btree ("room_type_id");--> statement-breakpoint

-- Rooms held by a reservation ------------------------------------------------
CREATE TABLE "reservation_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reservation_id" uuid NOT NULL,
	"room_id" uuid NOT NULL,
	"stay" daterange NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "reservation_rooms" ADD CONSTRAINT "reservation_rooms_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservation_rooms" ADD CONSTRAINT "reservation_rooms_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservation_rooms_reservation_idx" ON "reservation_rooms" USING btree ("reservation_id");--> statement-breakpoint
CREATE INDEX "reservation_rooms_room_idx" ON "reservation_rooms" USING btree ("room_id");--> statement-breakpoint
CREATE UNIQUE INDEX "reservation_rooms_active_unique" ON "reservation_rooms" USING btree ("reservation_id","room_id") WHERE "reservation_rooms"."active";--> statement-breakpoint
-- A room can never be held twice for overlapping nights: enforced by the database.
ALTER TABLE "reservation_rooms" ADD CONSTRAINT "reservation_rooms_no_overlap" EXCLUDE USING gist ("room_id" WITH =, "stay" WITH &&) WHERE ("active");--> statement-breakpoint

-- Audit trail ----------------------------------------------------------------
CREATE TABLE "reservation_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reservation_id" uuid NOT NULL,
	"actor_user_id" text,
	"type" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "reservation_events" ADD CONSTRAINT "reservation_events_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservation_events" ADD CONSTRAINT "reservation_events_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservation_events_reservation_idx" ON "reservation_events" USING btree ("reservation_id","created_at");--> statement-breakpoint
-- Append-only: UPDATE and DELETE are rejected (TRUNCATE is not used by the app).
CREATE FUNCTION "reservation_events_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	RAISE EXCEPTION 'reservation_events is append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "reservation_events_no_change" BEFORE UPDATE OR DELETE ON "reservation_events" FOR EACH ROW EXECUTE FUNCTION "reservation_events_append_only"();--> statement-breakpoint

-- Day passes ------------------------------------------------------------------
CREATE TABLE "day_pass_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" "day_pass_status" DEFAULT 'pending' NOT NULL,
	"visit_date" date NOT NULL,
	"adults" integer NOT NULL,
	"children" integer DEFAULT 0 NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"message" text,
	"estimated_total_dzd" integer NOT NULL,
	"handled_by" text,
	"ip_hash" text,
	CONSTRAINT "day_pass_requests_reference_unique" UNIQUE("reference"),
	CONSTRAINT "day_pass_requests_party_check" CHECK ("day_pass_requests"."adults" >= 1 and "day_pass_requests"."children" >= 0)
);--> statement-breakpoint
ALTER TABLE "day_pass_requests" ADD CONSTRAINT "day_pass_requests_handled_by_user_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "day_pass_requests_visit_status_idx" ON "day_pass_requests" USING btree ("visit_date","status");--> statement-breakpoint
CREATE INDEX "day_pass_requests_ip_hash_created_at_idx" ON "day_pass_requests" USING btree ("ip_hash","created_at");--> statement-breakpoint

-- Settings ---------------------------------------------------------------------
CREATE TABLE "hotel_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
