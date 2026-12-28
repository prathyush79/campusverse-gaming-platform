import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auctionBids, auctionChatMessages, auctionMembers, auctionRooms, users, type User } from "@/db/schema";
import { AUCTION_PLAYERS } from "@/lib/auction/players";
import { HttpError } from "@/lib/server/http";

const SETTINGS = { teamLimit: 8, minTeams: 2, budget: 120, squadSize: 11, increment: 0.2, timerSeconds: 10 };
const TEAM_COLORS = ["#ff7968", "#55c7a5", "#78a9ff", "#d6a6ff", "#f0bd62", "#68d4df", "#f18ab3", "#b4d77a"] as const;
type SquadPick = { playerId: string; price: number };
type AuctionState = { playerIds: string[]; lotIndex: number; currentBid: number; currentBidderMemberId: string | null; endsAt: number | null; pausedAt?: number | null; pausedRemainingMs?: number | null; soldPlayerIds: string[]; unsoldPlayerIds: string[]; rtmPending?: { playerId: string; price: number; winnerMemberId: string; expiresAt: number } | null; rtmUses?: Record<string, number> };
const roomCode = () => crypto.randomBytes(4).toString("hex").toUpperCase();

export async function createAuctionRoom(user: User, nameRaw: string) {
  const name = nameRaw.trim().slice(0, 40) || "Friends Auction";
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = roomCode();
    try {
      return await db.transaction(async (tx) => {
        const [room] = await tx.insert(auctionRooms).values({ code, name, hostId: user.id, settings: SETTINGS, state: {} }).returning();
        await tx.insert(auctionMembers).values({ roomId: room.id, userId: user.id, teamName: `${user.displayName.slice(0, 20)} XI`, budgetRemaining: SETTINGS.budget, squad: [] });
        return { code: room.code, name: room.name, status: room.status };
      });
    } catch (error) {
      if (attempt === 4) throw error;
    }
  }
  throw new HttpError("Could not create the auction room. Try again.", 500);
}

export async function listAuctionRooms(userId: string) {
  const memberships = await db.select({ room: auctionRooms }).from(auctionMembers).innerJoin(auctionRooms, eq(auctionRooms.id, auctionMembers.roomId)).where(eq(auctionMembers.userId, userId)).orderBy(desc(auctionRooms.createdAt)).limit(20);
  return memberships.map(({ room }) => ({ code: room.code, name: room.name, status: room.status, createdAt: room.createdAt }));
}

export async function joinAuctionRoom(user: User, codeRaw: string, teamNameRaw?: string) {
  const code = codeRaw.trim().toUpperCase();
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, code)).for("update");
    if (!room || room.status !== "waiting") throw new HttpError("Room not found or the auction has already started.", 404);
    const [existing] = await tx.select().from(auctionMembers).where(and(eq(auctionMembers.roomId, room.id), eq(auctionMembers.userId, user.id)));
    if (existing) return { code, teamName: existing.teamName };
    const members = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id));
    if (members.length >= SETTINGS.teamLimit) throw new HttpError("This auction already has 8 teams.", 409);
    const clean = (teamNameRaw || `${user.displayName} XI`).trim().slice(0, 24) || `${user.displayName} XI`;
    const [member] = await tx.insert(auctionMembers).values({ roomId: room.id, userId: user.id, teamName: clean, budgetRemaining: SETTINGS.budget, squad: [] }).returning();
    return { code, teamName: member.teamName };
  });
}

async function settleExpiredAuctionLot(codeRaw: string) {
  await db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update", { skipLocked: true });
    if (!room || room.status !== "live") return;
    const state = room.state as AuctionState;
    const now = Date.now();
    if (state.rtmPending) {
      if (now < state.rtmPending.expiresAt) return;
      const pending = state.rtmPending;
      const [winner] = await tx.select().from(auctionMembers).where(eq(auctionMembers.id, pending.winnerMemberId)).for("update");
      if (winner) {
        const squad = winner.squad as SquadPick[];
        await tx.update(auctionMembers).set({ budgetRemaining: winner.budgetRemaining - pending.price, squad: [...squad, { playerId: pending.playerId, price: pending.price }] }).where(eq(auctionMembers.id, winner.id));
        state.soldPlayerIds.push(pending.playerId);
        const soldPlayer = AUCTION_PLAYERS.find((item) => item.id === pending.playerId);
        if (soldPlayer) await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: winner.id, message: `__MOMENT__:SOLD|${winner.teamName}|${soldPlayer.name}|${pending.price}` });
      } else state.unsoldPlayerIds.push(pending.playerId);
      state.rtmPending = null;
      state.lotIndex += 1;
      state.currentBid = 0;
      state.currentBidderMemberId = null;
      const updatedMembers = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id));
      const settings = { ...SETTINGS, ...(room.settings as Partial<typeof SETTINGS>), budget: SETTINGS.budget, timerSeconds: 10 };
      const completed = updatedMembers.length > 0 && updatedMembers.every((m) => (m.squad as SquadPick[]).length >= settings.squadSize) || state.lotIndex >= state.playerIds.length;
      await tx.update(auctionRooms).set({ status: completed ? "completed" : "live", settings, state: { ...state, endsAt: completed ? null : Date.now() + 10_000 }, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
      if (completed) await tx.delete(auctionChatMessages).where(eq(auctionChatMessages.roomId, room.id));
      return;
    }
    if (!state.endsAt || now < state.endsAt) return;
    const playerId = state.playerIds[state.lotIndex];
    if (!playerId) return;
    if (state.currentBidderMemberId) {
      state.rtmPending = { playerId, price: state.currentBid, winnerMemberId: state.currentBidderMemberId, expiresAt: now + 5_000 };
      state.endsAt = null;
      await tx.update(auctionRooms).set({ state, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
      return;
    }
    state.unsoldPlayerIds.push(playerId);
    const unsoldPlayer = AUCTION_PLAYERS.find((item) => item.id === playerId);
    const hostMember = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id)).limit(1);
    if (unsoldPlayer && hostMember[0]) await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: hostMember[0].id, message: `__MOMENT__:UNSOLD|${unsoldPlayer.name}` });
    state.lotIndex += 1;
    state.currentBid = 0;
    state.currentBidderMemberId = null;
    const updatedMembers = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id));
    const settings = { ...SETTINGS, ...(room.settings as Partial<typeof SETTINGS>), budget: SETTINGS.budget, timerSeconds: 10 };
    const everySquadFull = updatedMembers.length > 0 && updatedMembers.every((m) => (m.squad as SquadPick[]).length >= settings.squadSize);
    const completed = everySquadFull || state.lotIndex >= state.playerIds.length;
    if (completed) {
      await tx.update(auctionRooms).set({ status: "completed", settings, state: { ...state, endsAt: null }, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
      await tx.delete(auctionChatMessages).where(eq(auctionChatMessages.roomId, room.id));
    } else {
      state.endsAt = Date.now() + 10_000;
      await tx.update(auctionRooms).set({ settings, state, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
    }
  });
}

export async function getAuctionRoom(userId: string, codeRaw: string) {
  const code = codeRaw.trim().toUpperCase();
  let [room] = await db.select().from(auctionRooms).where(eq(auctionRooms.code, code));
  if (!room) throw new HttpError("Auction room not found.", 404);
  const initialState = room.state as AuctionState;
  if (room.status === "live" && !initialState.pausedAt && ((initialState.endsAt && Date.now() >= initialState.endsAt) || (initialState.rtmPending && Date.now() >= initialState.rtmPending.expiresAt))) {
    // Only contend for the room lock when the current lot has actually expired.
    // Other managers' 1-second refreshes should remain read-only.
    await settleExpiredAuctionLot(code);
    [room] = await db.select().from(auctionRooms).where(eq(auctionRooms.code, code));
    if (!room) throw new HttpError("Auction room not found.", 404);
  }
  const members = await db.select({ member: auctionMembers, user: users }).from(auctionMembers).innerJoin(users, eq(users.id, auctionMembers.userId)).where(eq(auctionMembers.roomId, room.id)).orderBy(auctionMembers.joinedAt);
  const mine = members.find(({ member }) => member.userId === userId);
  if (!mine) throw new HttpError("This is a private room. Join with its invitation code first.", 403);
  const state = room.state as AuctionState;
  const currentPlayerId = state.playerIds?.[state.lotIndex];
  const currentPlayer = AUCTION_PLAYERS.find((p) => p.id === currentPlayerId) ?? null;
  const bids = await db.select({ bid: auctionBids, member: auctionMembers }).from(auctionBids).innerJoin(auctionMembers, eq(auctionMembers.id, auctionBids.memberId)).where(eq(auctionBids.roomId, room.id)).orderBy(desc(auctionBids.createdAt)).limit(12);
  if (room.status === "completed") await db.delete(auctionChatMessages).where(eq(auctionChatMessages.roomId, room.id));
  const chat = await db.select({ item: auctionChatMessages, member: auctionMembers }).from(auctionChatMessages).innerJoin(auctionMembers, eq(auctionMembers.id, auctionChatMessages.memberId)).where(eq(auctionChatMessages.roomId, room.id)).orderBy(desc(auctionChatMessages.createdAt)).limit(50);
  return {
    code: room.code, name: room.name, status: room.status, hostId: room.hostId, isHost: room.hostId === userId,
    settings: { ...SETTINGS, ...(room.settings as Partial<typeof SETTINGS>), budget: SETTINGS.budget }, state: room.state, currentPlayer,
    members: members.map(({ member, user }) => ({ id: member.id, userId: member.userId, displayName: user.displayName, teamName: member.teamName, teamColor: member.teamColor, teamColorChosen: member.teamColorChosen, budgetRemaining: room.status === "waiting" ? SETTINGS.budget : member.budgetRemaining, squad: member.squad as SquadPick[] })),
    myMemberId: mine.member.id,
    bids: bids.map(({ bid, member }) => ({ amount: bid.amount, playerId: bid.playerId, teamName: member.teamName, teamColor: member.teamColor, createdAt: bid.createdAt })),
    chat: chat.reverse().map(({ item, member }) => ({ id: item.id, memberId: member.id, teamName: item.message.startsWith("__MOMENT__:") ? "LIVE UPDATE" : item.message.startsWith("__REACTION__:") ? member.teamName : member.teamName, displayName: item.message.startsWith("__MOMENT__:") ? "AUCTION MOMENT" : item.message.startsWith("__REACTION__:") ? "REACTION" : members.find(({member: m}) => m.id === member.id)?.user.displayName ?? member.teamName, teamColor: item.message.startsWith("__MOMENT__:") ? "#ffd65a" : member.teamColor, message: item.message, createdAt: item.createdAt })),
    players: AUCTION_PLAYERS,
  };
}

export async function setAuctionTeamColor(userId: string, codeRaw: string, colorRaw: string) {
  const color = colorRaw.trim().toLowerCase();
  if (!(TEAM_COLORS as readonly string[]).includes(color)) throw new HttpError("Choose one of the available team colours.", 400);
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update");
    if (!room) throw new HttpError("Auction room not found.", 404);
    const [member] = await tx.select().from(auctionMembers).where(and(eq(auctionMembers.roomId, room.id), eq(auctionMembers.userId, userId)));
    if (!member) throw new HttpError("Join this private auction first.", 403);
    if (room.status !== "waiting") throw new HttpError("Team colours are locked once the auction starts.", 400);
    if (member.teamColorChosen) throw new HttpError("Your team colour has already been chosen.", 400);
    await tx.update(auctionMembers).set({ teamColor: color, teamColorChosen: true }).where(eq(auctionMembers.id, member.id));
    return { ok: true, teamColor: color };
  });
}

export async function startAuction(userId: string, codeRaw: string) {
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update");
    if (!room) throw new HttpError("Auction room not found.", 404);
    if (room.hostId !== userId) throw new HttpError("Only the host can start the auction.", 403);
    if (room.status !== "waiting") throw new HttpError("This auction has already started.");
    const members = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id));
    if (members.length < SETTINGS.minTeams) throw new HttpError("At least 2 team managers must join.");
    const playerIds = AUCTION_PLAYERS.map((p) => p.id);
    const roomSettings = { ...SETTINGS, ...(room.settings as Partial<typeof SETTINGS>), budget: SETTINGS.budget, timerSeconds: 10 };
    // Lock every manager to the same 120 Cr purse when the auction starts.
    // Waiting rooms may have been created by an older build with a different default.
    for (const member of members) {
      await tx.update(auctionMembers).set({ budgetRemaining: SETTINGS.budget }).where(eq(auctionMembers.id, member.id));
    }
    const state: AuctionState = { playerIds, lotIndex: 0, currentBid: 0, currentBidderMemberId: null, endsAt: Date.now() + roomSettings.timerSeconds * 1000, soldPlayerIds: [], unsoldPlayerIds: [], rtmUses: {} };
    await tx.update(auctionRooms).set({ status: "live", settings: roomSettings, state, startedAt: new Date(), updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
    return { ok: true };
  });
}

export async function pauseAuction(userId: string, codeRaw: string) {
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update");
    if (!room || room.status !== "live") throw new HttpError("Auction is not live.");
    if (room.hostId !== userId) throw new HttpError("Only the room host can pause the auction.", 403);
    const state = room.state as AuctionState;
    if (state.pausedAt) return { ok: true, paused: true };
    const remaining = state.endsAt ? Math.max(0, state.endsAt - Date.now()) : 0;
    state.pausedAt = Date.now();
    state.pausedRemainingMs = remaining;
    state.endsAt = null;
    await tx.update(auctionRooms).set({ state, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
    return { ok: true, paused: true, remainingMs: remaining };
  });
}

export async function resumeAuction(userId: string, codeRaw: string) {
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update");
    if (!room || room.status !== "live") throw new HttpError("Auction is not live.");
    if (room.hostId !== userId) throw new HttpError("Only the room host can resume the auction.", 403);
    const state = room.state as AuctionState;
    if (!state.pausedAt) return { ok: true, paused: false };
    const remaining = Math.max(0, state.pausedRemainingMs ?? 0);
    state.endsAt = Date.now() + remaining;
    state.pausedAt = null;
    state.pausedRemainingMs = null;
    await tx.update(auctionRooms).set({ state, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
    return { ok: true, paused: false, endsAt: state.endsAt };
  });
}

export async function placeAuctionBid(userId: string, codeRaw: string, incrementRaw = 1) {
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update");
    if (!room || room.status !== "live") throw new HttpError("Auction is not live.");
    const state = room.state as AuctionState;
    if (state.pausedAt) throw new HttpError("The host has paused this auction.");
    if (!state.endsAt || Date.now() >= state.endsAt) throw new HttpError("Bidding has closed for this player.");
    const playerId = state.playerIds[state.lotIndex];
    const player = AUCTION_PLAYERS.find((p) => p.id === playerId);
    if (!player) throw new HttpError("No player is currently up for auction.");
    const [member] = await tx.select().from(auctionMembers).where(and(eq(auctionMembers.roomId, room.id), eq(auctionMembers.userId, userId)));
    if (!member) throw new HttpError("Join this auction before bidding.", 403);
    const squad = member.squad as SquadPick[];
    if (squad.length >= SETTINGS.squadSize) throw new HttpError("Your squad is full.");
    if (squad.some((p) => p.playerId === player.id)) throw new HttpError("Your team already owns this player.");
    const settings = { ...SETTINGS, ...(room.settings as Partial<typeof SETTINGS>), budget: SETTINGS.budget };
    const increment = state.currentBid >= 10 ? 0.25 : 0.2;
    const nextBid = state.currentBid === 0 ? player.basePrice : Number((state.currentBid + increment).toFixed(2));
    const remainingSlots = settings.squadSize - squad.length - 1;
    if (member.budgetRemaining - nextBid < remainingSlots * player.basePrice) throw new HttpError("Keep enough budget for the rest of your squad.");
    if (state.currentBidderMemberId === member.id) throw new HttpError("Your team already holds the highest bid.");
    await tx.insert(auctionBids).values({ roomId: room.id, memberId: member.id, playerId: player.id, amount: nextBid });
    await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: member.id, message: `__MOMENT__:BID|${member.teamName}|${player.name}|${nextBid}` });
    state.currentBid = nextBid;
    state.currentBidderMemberId = member.id;
    state.endsAt = Date.now() + 10_000;
    await tx.update(auctionRooms).set({ state, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
    return { ok: true, amount: nextBid };
  });
}

export async function useAuctionRtm(userId: string, codeRaw: string) {
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update");
    if (!room || room.status !== "live") throw new HttpError("Auction is not live.");
    const state = room.state as AuctionState;
    const pending = state.rtmPending;
    if (!pending || Date.now() >= pending.expiresAt) throw new HttpError("The RTM window has closed.");
    const [member] = await tx.select().from(auctionMembers).where(and(eq(auctionMembers.roomId, room.id), eq(auctionMembers.userId, userId))).for("update");
    if (!member) throw new HttpError("Join this auction before using RTM.", 403);
    if (member.id === pending.winnerMemberId) throw new HttpError("The winning team cannot use RTM on its own player.");
    const used = state.rtmUses?.[member.id] ?? 0;
    if (used >= 2) throw new HttpError("Your team has used both RTM cards.");
    const squad = member.squad as SquadPick[];
    if (squad.length >= SETTINGS.squadSize) throw new HttpError("Your squad is full.");
    const remainingSlots = SETTINGS.squadSize - squad.length - 1;
    if (member.budgetRemaining - pending.price < remainingSlots * 2) throw new HttpError("Keep enough budget for the rest of your squad.");
    await tx.update(auctionMembers).set({ budgetRemaining: member.budgetRemaining - pending.price, squad: [...squad, { playerId: pending.playerId, price: pending.price }] }).where(eq(auctionMembers.id, member.id));
    state.rtmUses = { ...(state.rtmUses ?? {}), [member.id]: used + 1 };
    state.rtmPending = null;
    state.soldPlayerIds.push(pending.playerId);
    await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: member.id, message: `__MOMENT__:RTM|${member.teamName}|${AUCTION_PLAYERS.find((item) => item.id === pending.playerId)?.name ?? "Player"}|${pending.price}` });
    state.lotIndex += 1;
    state.currentBid = 0;
    state.currentBidderMemberId = null;
    const members = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id));
    const completed = members.every((item) => (item.id === member.id ? squad.length + 1 : (item.squad as SquadPick[]).length) >= SETTINGS.squadSize) || state.lotIndex >= state.playerIds.length;
    await tx.update(auctionRooms).set({ status: completed ? "completed" : "live", state: { ...state, endsAt: completed ? null : Date.now() + 10_000 }, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
     if (completed) await tx.delete(auctionChatMessages).where(eq(auctionChatMessages.roomId, room.id));
    return { ok: true, price: pending.price, remainingRtm: 2 - used - 1 };
  });
}

export async function advanceAuction(userId: string, codeRaw: string, forceUnsold = false) {
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase())).for("update");
    if (!room || room.status !== "live") throw new HttpError("Auction is not live.");
    if (room.hostId !== userId) throw new HttpError("Only the host can close a player lot.", 403);
    const state = room.state as AuctionState;
    const playerId = state.playerIds[state.lotIndex];
    if (!playerId) throw new HttpError("There are no more players.");
    if (!forceUnsold && state.endsAt && Date.now() < state.endsAt) throw new HttpError("Wait for the bidding timer to finish.");
    const player = AUCTION_PLAYERS.find((p) => p.id === playerId);
    if (forceUnsold) {
      state.unsoldPlayerIds.push(playerId);
      const hostMember = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id)).limit(1);
      if (hostMember[0]) await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: hostMember[0].id, message: `__MOMENT__:UNSOLD|${player?.name ?? "Player"}` });
    } else if (state.currentBidderMemberId && player) {
      const [winner] = await tx.select().from(auctionMembers).where(eq(auctionMembers.id, state.currentBidderMemberId)).for("update");
      if (!winner) throw new HttpError("Winning team could not be found.", 500);
      const squad = winner.squad as SquadPick[];
      await tx.update(auctionMembers).set({ budgetRemaining: winner.budgetRemaining - state.currentBid, squad: [...squad, { playerId, price: state.currentBid }] }).where(eq(auctionMembers.id, winner.id));
      state.soldPlayerIds.push(playerId);
      await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: winner.id, message: `__MOMENT__:SOLD|${winner.teamName}|${player?.name ?? "Player"}|${state.currentBid}` });
    } else {
      state.unsoldPlayerIds.push(playerId);
      const hostMember = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id)).limit(1);
      if (hostMember[0]) await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: hostMember[0].id, message: `__MOMENT__:UNSOLD|${player?.name ?? "Player"}` });
    }
    state.lotIndex += 1;
    state.currentBid = 0;
    state.currentBidderMemberId = null;
    const updatedMembers = await tx.select().from(auctionMembers).where(eq(auctionMembers.roomId, room.id));
    const settings = { ...SETTINGS, ...(room.settings as Partial<typeof SETTINGS>), budget: SETTINGS.budget };
    const everySquadFull = updatedMembers.length > 0 && updatedMembers.every((m) => (m.squad as SquadPick[]).length >= settings.squadSize);
    const completed = everySquadFull || state.lotIndex >= state.playerIds.length;
    if (completed) {
      await tx.update(auctionRooms).set({ status: "completed", state: { ...state, endsAt: null }, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
      await tx.delete(auctionChatMessages).where(eq(auctionChatMessages.roomId, room.id));
    } else {
      state.endsAt = Date.now() + 10_000;
      await tx.update(auctionRooms).set({ state, updatedAt: new Date() }).where(eq(auctionRooms.id, room.id));
    }
    return { ok: true, completed };
  });
}


export async function sendAuctionChatMessage(userId: string, codeRaw: string, messageRaw: string) {
  const message = messageRaw.trim().slice(0, 500);
  if (!message) throw new HttpError("Write a message first.", 400);
  return db.transaction(async (tx) => {
    const [room] = await tx.select().from(auctionRooms).where(eq(auctionRooms.code, codeRaw.toUpperCase()));
    if (!room) throw new HttpError("Auction room not found.", 404);
    const [member] = await tx.select().from(auctionMembers).where(and(eq(auctionMembers.roomId, room.id), eq(auctionMembers.userId, userId)));
    if (!member) throw new HttpError("Join this private auction before chatting.", 403);
    if (message.startsWith("__MOMENT__:")) throw new HttpError("Auction moments are system messages.", 400);
    if (message.startsWith("__REACTION__:") && !["😂","😭","😍","🥰","❤️","🔥","👏","😮","😎","🤝","💀","🥳","😢","🤣","💯","🙌","🤩","🙏"].includes(message.slice("__REACTION__:".length))) throw new HttpError("Unsupported reaction.", 400);
    if (room.status === "completed") throw new HttpError("This auction chat has ended.", 400);
    const [saved] = await tx.insert(auctionChatMessages).values({ roomId: room.id, memberId: member.id, message }).returning();
    return { ok: true, id: saved.id };
  });
}
