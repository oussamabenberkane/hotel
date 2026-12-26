-- The app now has a single role, the owner. Former staff accounts are closed, not deleted:
-- their names stay in the reservation history.
DELETE FROM "session" WHERE "user_id" IN (SELECT "id" FROM "user" WHERE "role" <> 'owner');--> statement-breakpoint
UPDATE "user" SET "is_active" = false, "updated_at" = now() WHERE "role" <> 'owner' AND "is_active";
