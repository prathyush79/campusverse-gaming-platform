import { readBody, str, withUser } from "@/lib/server/http";
import { createAuctionRoom, listAuctionRooms } from "@/lib/server/auction";
export const dynamic = "force-dynamic";
export async function GET() {
  return withUser(async (user) => Response.json({ rooms: await listAuctionRooms(user.id) }));
}
export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = await readBody(req);
    const room = await createAuctionRoom(user, str(body.name, 40));
    return Response.json(room, { status: 201 });
  });
}
