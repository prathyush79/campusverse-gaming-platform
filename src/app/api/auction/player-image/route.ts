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
    if (!response.ok) return Response.json({ imageUrl: null }, { headers: { "Cache-Control": "public, s-maxage=3600" } });
    const page = await response.json() as { thumbnail?: { source?: string }; originalimage?: { source?: string } };
    const imageUrl = page.thumbnail?.source || page.originalimage?.source || null;
    return Response.json({ imageUrl }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch {
    return Response.json({ imageUrl: null }, { headers: { "Cache-Control": "public, s-maxage=3600" } });
  }
}
