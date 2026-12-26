import { AUCTION_PLAYERS } from "@/lib/auction/players";

export const revalidate = 86400;

export async function GET(request: Request) {
  const playerId = new URL(request.url).searchParams.get("playerId") || "";
  const player = AUCTION_PLAYERS.find((item) => item.id === playerId);
  if (!player) return Response.json({ imageUrl: null }, { status: 404 });
  try {
    const title = encodeURIComponent(player.name.replace(/ /g, "_"));
    const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`, {
      headers: { "User-Agent": "FIASCO-Auction/1.0 (player card thumbnails)" },
      next: { revalidate: 86400 },
    });
    if (!response.ok) return new Response(null, { status: 404 });
    const page = await response.json() as { thumbnail?: { source?: string }; originalimage?: { source?: string } };
    const imageUrl = page.thumbnail?.source || page.originalimage?.source || null;
    return imageUrl ? Response.redirect(imageUrl, 302) : new Response(null, { status: 404 });
  } catch {
    return new Response(null, { status: 404 });
  }
}
