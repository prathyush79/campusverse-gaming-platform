ALTER TABLE auction_members
  ALTER COLUMN budget_remaining TYPE numeric(10,2)
  USING budget_remaining::numeric(10,2);

ALTER TABLE auction_bids
  ALTER COLUMN amount TYPE numeric(10,2)
  USING amount::numeric(10,2);

UPDATE auction_rooms
SET settings = jsonb_set(COALESCE(settings, '{}'::jsonb), '{increment}', '0.2'::jsonb, true)
WHERE settings IS NOT NULL;