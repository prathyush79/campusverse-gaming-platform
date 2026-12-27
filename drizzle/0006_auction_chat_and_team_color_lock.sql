CREATE TABLE IF NOT EXISTS public.auction_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.auction_rooms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.auction_members(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auction_chat_room_created_idx
  ON public.auction_chat_messages (room_id, created_at);
ALTER TABLE public.auction_chat_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auction_chat_messages FROM anon, authenticated;
ALTER TABLE public.auction_members
  ADD COLUMN IF NOT EXISTS team_color_chosen boolean NOT NULL DEFAULT false;