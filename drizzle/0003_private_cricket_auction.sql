CREATE TABLE IF NOT EXISTS "auction_rooms" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "code" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "host_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "status" text NOT NULL DEFAULT 'waiting',
  "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "state" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamp NOT NULL DEFAULT now(),
  "started_at" timestamp,
  "updated_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "auction_rooms_host_idx" ON "auction_rooms" ("host_id");
CREATE INDEX IF NOT EXISTS "auction_rooms_status_idx" ON "auction_rooms" ("status");

CREATE TABLE IF NOT EXISTS "auction_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "room_id" uuid NOT NULL REFERENCES "auction_rooms"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "team_name" text NOT NULL,
  "budget_remaining" integer NOT NULL DEFAULT 1000,
  "squad" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "joined_at" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "auction_members_room_user_unique" ON "auction_members" ("room_id", "user_id");
CREATE INDEX IF NOT EXISTS "auction_members_room_idx" ON "auction_members" ("room_id");

CREATE TABLE IF NOT EXISTS "auction_bids" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "room_id" uuid NOT NULL REFERENCES "auction_rooms"("id") ON DELETE CASCADE,
  "member_id" uuid NOT NULL REFERENCES "auction_members"("id") ON DELETE CASCADE,
  "player_id" text NOT NULL,
  "amount" integer NOT NULL,
  "created_at" timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "auction_bids_room_created_idx" ON "auction_bids" ("room_id", "created_at");
