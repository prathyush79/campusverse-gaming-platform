ALTER TABLE "auction_members"
  ADD COLUMN IF NOT EXISTS "team_color" text NOT NULL DEFAULT '#ff7968';
