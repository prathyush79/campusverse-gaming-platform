import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { getCurrentUser, isAdmin, isVerified, rateLimited } from "@/lib/server/auth";
import { campusAnnouncements, campusEvents, campusNotifications, communityComments, communityPollOptions, communityPollVotes, communityPolls, communityPosts, communityReactions, communityReports, confessions, eventRegistrations, moderationQueue } from "@/db/community-schema";
import { users } from "@/db/schema";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
const cleanText = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const validScope = (scope: unknown): scope is "global" | "intercollege" | "college" => scope === "global" || scope === "intercollege" || scope === "college";

async function requireCollegeAccess(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>, scope: string) {
  if (scope !== "college") return true;
  return isVerified(user) && Boolean(user.collegeId);
}

function canManageScope(user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>, scope: string) {
  return user.role === "admin" || (user.role === "college_admin" && scope === "college" && isVerified(user));
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  const { searchParams } = new URL(request.url);
  const requestedScope = searchParams.get("scope");
  const scope = validScope(requestedScope) ? requestedScope : "global";
  if (scope === "college" && (!user || !(await requireCollegeAccess(user, scope)))) return json({ error: "Verified college membership is required." }, 403);
  const scoped = scope === "college" ? and(eq(communityPosts.scope, "college"), eq(communityPosts.collegeId, user!.collegeId!)) : eq(communityPosts.scope, scope);

  const postRows = await db.select({ post: communityPosts, username: users.username, avatar: users.avatar }).from(communityPosts).innerJoin(users, eq(users.id, communityPosts.authorId)).where(scoped).orderBy(desc(communityPosts.createdAt)).limit(50);
  const postIds = postRows.map(({ post }) => post.id);
  const [commentRows, reactionRows, pollRows, confessionRows, eventRows, announcementRows, notificationRows] = await Promise.all([
    postIds.length ? db.select({ comment: communityComments, username: users.username }).from(communityComments).innerJoin(users, eq(users.id, communityComments.authorId)).where(inArray(communityComments.postId, postIds)).orderBy(desc(communityComments.createdAt)).limit(200) : Promise.resolve([]),
    postIds.length ? db.select({ postId: communityReactions.postId, userId: communityReactions.userId }).from(communityReactions).where(inArray(communityReactions.postId, postIds)) : Promise.resolve([]),
    db.select({ poll: communityPolls, username: users.username }).from(communityPolls).innerJoin(users, eq(users.id, communityPolls.authorId)).where(scope === "college" ? and(eq(communityPolls.scope, "college"), eq(communityPolls.collegeId, user!.collegeId!)) : eq(communityPolls.scope, scope)).orderBy(desc(communityPolls.createdAt)).limit(30),
    db.select({ id: confessions.id, body: confessions.body, createdAt: confessions.createdAt }).from(confessions).where(and(eq(confessions.status, "approved"), scope === "college" ? and(eq(confessions.scope, "college"), eq(confessions.collegeId, user!.collegeId!)) : eq(confessions.scope, scope))).orderBy(desc(confessions.createdAt)).limit(30),
    db.select({ event: campusEvents }).from(campusEvents).where(and(eq(campusEvents.status, "published"), scope === "college" ? and(eq(campusEvents.scope, "college"), eq(campusEvents.collegeId, user!.collegeId!)) : eq(campusEvents.scope, scope), sql`${campusEvents.startsAt} > now()`)).orderBy(campusEvents.startsAt).limit(30),
    db.select().from(campusAnnouncements).where(and(scope === "college" ? and(eq(campusAnnouncements.scope, "college"), eq(campusAnnouncements.collegeId, user!.collegeId!)) : eq(campusAnnouncements.scope, scope), or(isNull(campusAnnouncements.expiresAt), sql`${campusAnnouncements.expiresAt} > now()`))).orderBy(desc(campusAnnouncements.createdAt)).limit(10),
    user ? db.select().from(campusNotifications).where(eq(campusNotifications.userId, user.id)).orderBy(desc(campusNotifications.createdAt)).limit(20) : Promise.resolve([]),
  ]);

  const pollIds = pollRows.map(({ poll }) => poll.id);
  const [optionRows, voteRows, registrationRows] = await Promise.all([
    pollIds.length ? db.select().from(communityPollOptions).where(inArray(communityPollOptions.pollId, pollIds)).orderBy(communityPollOptions.position) : Promise.resolve([]),
    pollIds.length ? db.select().from(communityPollVotes).where(inArray(communityPollVotes.pollId, pollIds)) : Promise.resolve([]),
    user && eventRows.length ? db.select().from(eventRegistrations).where(and(eq(eventRegistrations.userId, user.id), inArray(eventRegistrations.eventId, eventRows.map(({ event }) => event.id)))) : Promise.resolve([]),
  ]);

  const commentsByPost = new Map<string, typeof commentRows>();
  for (const row of commentRows) commentsByPost.set(row.comment.postId, [...(commentsByPost.get(row.comment.postId) ?? []), row]);
  const reactionsByPost = new Map<string, number>();
  for (const row of reactionRows) reactionsByPost.set(row.postId, (reactionsByPost.get(row.postId) ?? 0) + 1);
  const optionsByPoll = new Map<string, typeof optionRows>();
  for (const option of optionRows) optionsByPoll.set(option.pollId, [...(optionsByPoll.get(option.pollId) ?? []), option]);
  const registrations = new Set(registrationRows.map((row) => row.eventId));

  const canModerate = Boolean(user && isAdmin(user));
  const moderationFilter = user?.role === "admin" ? (scope === "college" && user.collegeId ? and(eq(confessions.scope, "college"), eq(confessions.collegeId, user.collegeId)) : eq(confessions.scope, scope)) : user?.collegeId ? and(eq(confessions.scope, "college"), eq(confessions.collegeId, user.collegeId)) : eq(confessions.id, "00000000-0000-0000-0000-000000000000");
  const [moderationRows, reportsCount, reportRows] = canModerate && user ? await Promise.all([
    db.select({ confession: confessions, queue: moderationQueue }).from(moderationQueue).innerJoin(confessions, eq(confessions.id, moderationQueue.confessionId)).where(and(eq(moderationQueue.status, "pending"), moderationFilter)).orderBy(moderationQueue.createdAt).limit(25),
    user.role === "admin" ? db.select({ count: sql<number>`count(*)::int` }).from(communityReports).where(eq(communityReports.status, "open")) : Promise.resolve([{ count: 0 }]),
    user.role === "admin" ? db.select().from(communityReports).where(eq(communityReports.status, "open")).orderBy(desc(communityReports.createdAt)).limit(25) : Promise.resolve([]),
  ]) : [[], [], []];

  const popular = searchParams.get("sort") === "popular";
  const posts = postRows.map(({ post, username, avatar }) => ({
    id: post.id, authorId: post.authorId, body: post.body, category: post.category, scope: post.scope, username, updatedAt: post.updatedAt, avatar: ({ fox: "F", owl: "O", cat: "C", bear: "B", panda: "P", dog: "D" } as Record<string, string>)[avatar] ?? "S", createdAt: post.createdAt,
    comments: (commentsByPost.get(post.id) ?? []).reverse().map(({ comment, username: commentUsername }) => ({ id: comment.id, body: comment.body, username: commentUsername, createdAt: comment.createdAt })),
    reactions: reactionsByPost.get(post.id) ?? 0, reacted: Boolean(user && reactionRows.some((row) => row.postId === post.id && row.userId === user.id)),
  }));
  if (popular) posts.sort((a, b) => b.reactions + b.comments.length - a.reactions - a.comments.length);

  return json({
    posts,
    polls: pollRows.map(({ poll, username }) => ({ id: poll.id, question: poll.question, username, scope: poll.scope, expiresAt: poll.expiresAt, totalVotes: voteRows.filter((vote) => vote.pollId === poll.id).length, votedOptionId: user ? voteRows.find((vote) => vote.pollId === poll.id && vote.userId === user.id)?.optionId ?? null : null, options: (optionsByPoll.get(poll.id) ?? []).map((option) => ({ id: option.id, label: option.label, votes: voteRows.filter((vote) => vote.optionId === option.id).length })) })),
    confessions: confessionRows,
    events: await Promise.all(eventRows.map(async ({ event }) => ({ id: event.id, title: event.title, description: event.description, location: event.location, startsAt: event.startsAt, category: event.category, limit: event.registrationLimit, registrations: (await db.select({ count: sql<number>`count(*)::int` }).from(eventRegistrations).where(eq(eventRegistrations.eventId, event.id)))[0]?.count ?? 0, registered: registrations.has(event.id) }))),
    announcements: announcementRows.map((item) => ({ ...item, pinned: item.pinned === "true" })),
    notifications: notificationRows,
    moderation: moderationRows.map(({ confession, queue }) => ({ id: confession.id, body: confession.body, createdAt: queue.createdAt })),
    openReports: reportsCount[0]?.count ?? 0,
    reports: reportRows,
    canModerate, canManageEvents: Boolean(user && (user.role === "admin" || (user.role === "college_admin" && scope === "college" && isVerified(user)))), collegeId: user?.collegeId ?? null, collegeVerified: Boolean(user && isVerified(user)), viewerId: user?.id ?? null, isAuthenticated: Boolean(user),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return json({ error: "Sign in to join the community." }, 401);
  const payload = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!payload || typeof payload.action !== "string") return json({ error: "Invalid request." }, 400);
  const action = payload.action;
  const scope = validScope(payload.scope) ? payload.scope : "global";
  if (!(await requireCollegeAccess(user, scope))) return json({ error: "Verified college membership is required." }, 403);
  const collegeId = scope === "college" ? user.collegeId : null;
  const limited = (max = 8) => rateLimited(`${user.id}:community:${action}`, max, 60 * 60_000);
  const notify = async (userId: string, type: string, title: string, body: string, href?: string) => {
    if (userId !== user.id) await db.insert(campusNotifications).values({ userId, type, title, body: body.slice(0, 180), href });
  };

  try {
    if (action === "create-post") {
      const body = cleanText(payload.body, 1500); const category = cleanText(payload.category, 32);
      if (!body || !["General", "Gaming", "College Life", "Campus Life", "Questions", "Entertainment", "Discussions"].includes(category)) return json({ error: "Choose a valid category and write a post." }, 400);
      if (limited(10)) return json({ error: "You are posting too quickly. Try again later." }, 429);
      await db.insert(communityPosts).values({ authorId: user.id, body, category, scope, collegeId });
      return json({ ok: true }, 201);
    }
    if (action === "edit-post") {
      const id = cleanText(payload.id, 40);
      const body = cleanText(payload.body, 1500);
      const category = cleanText(payload.category, 32);
      if (!body || !["General", "Gaming", "College Life", "Campus Life", "Questions", "Entertainment", "Discussions"].includes(category)) return json({ error: "Choose a valid category and write a post." }, 400);
      const [updated] = await db.update(communityPosts).set({ body, category, updatedAt: new Date() }).where(and(eq(communityPosts.id, id), eq(communityPosts.authorId, user.id))).returning({ id: communityPosts.id });
      return updated ? json({ ok: true }) : json({ error: "Post not found or not yours." }, 404);
    }
    if (action === "delete-post") {
      const id = cleanText(payload.id, 40); const deleted = await db.delete(communityPosts).where(and(eq(communityPosts.id, id), eq(communityPosts.authorId, user.id))).returning({ id: communityPosts.id });
      return deleted.length ? json({ ok: true }) : json({ error: "Post not found or not yours." }, 404);
    }
    if (action === "comment") {
      const postId = cleanText(payload.postId, 40); const body = cleanText(payload.body, 500);
      if (!body || limited(30)) return json({ error: body ? "Comment rate limit reached." : "Write a comment first." }, body ? 429 : 400);
      const [post] = await db.select().from(communityPosts).where(eq(communityPosts.id, postId)).limit(1);
      if (!post || (post.scope === "college" && (!isVerified(user) || post.collegeId !== user.collegeId))) return json({ error: "Discussion not found." }, 404);
      const [comment] = await db.insert(communityComments).values({ postId, authorId: user.id, body }).returning();
      await notify(post.authorId, "comment", "New reply", `${user.username} replied to your post.`, "/community");
      return json({ id: comment.id }, 201);
    }
    if (action === "react") {
      const postId = cleanText(payload.postId, 40); const [post] = await db.select().from(communityPosts).where(eq(communityPosts.id, postId)).limit(1);
      if (!post || (post.scope === "college" && (!isVerified(user) || post.collegeId !== user.collegeId))) return json({ error: "Discussion not found." }, 404);
      const [existing] = await db.select().from(communityReactions).where(and(eq(communityReactions.postId, postId), eq(communityReactions.userId, user.id))).limit(1);
      if (existing) await db.delete(communityReactions).where(eq(communityReactions.id, existing.id));
      else { await db.insert(communityReactions).values({ postId, userId: user.id }).onConflictDoNothing(); await notify(post.authorId, "reaction", "Someone appreciated your post", `${user.username} reacted to your post.`, "/community"); }
      return json({ ok: true });
    }
    if (action === "create-poll") {
      const question = cleanText(payload.question, 220); const choices = Array.isArray(payload.options) ? payload.options.map((item) => cleanText(item, 100)) : [];
      const expiry = payload.expiresAt ? new Date(String(payload.expiresAt)) : null;
      if (question.length < 5 || choices.length < 2 || choices.length > 6 || choices.some((item) => !item) || new Set(choices.map((item) => item.toLowerCase())).size !== choices.length || (expiry && (Number.isNaN(expiry.getTime()) || expiry <= new Date() || expiry.getTime() > Date.now() + 90 * 86_400_000))) return json({ error: "Add a question, 2–6 distinct options and a valid future expiry (up to 90 days)." }, 400);
      if (limited(5)) return json({ error: "Poll creation limit reached." }, 429);
      const [poll] = await db.insert(communityPolls).values({ authorId: user.id, question, scope, collegeId, expiresAt: expiry }).returning();
      await db.insert(communityPollOptions).values(choices.map((label, position) => ({ pollId: poll.id, label, position })));
      return json({ id: poll.id }, 201);
    }
    if (action === "vote") {
      const pollId = cleanText(payload.pollId, 40); const optionId = cleanText(payload.optionId, 40);
      const [poll] = await db.select().from(communityPolls).where(eq(communityPolls.id, pollId)).limit(1);
      const [option] = await db.select().from(communityPollOptions).where(and(eq(communityPollOptions.id, optionId), eq(communityPollOptions.pollId, pollId))).limit(1);
      if (!poll || !option || (poll.scope === "college" && (!isVerified(user) || poll.collegeId !== user.collegeId))) return json({ error: "Poll or option not found." }, 404);
      if (poll.expiresAt && poll.expiresAt <= new Date()) return json({ error: "This poll has closed." }, 400);
      const inserted = await db.insert(communityPollVotes).values({ pollId, optionId, userId: user.id }).onConflictDoNothing().returning({ id: communityPollVotes.id });
      if (!inserted.length) return json({ error: "You have already voted in this poll." }, 409);
      await notify(poll.authorId, "poll", "New poll vote", `${user.username} voted in your poll.`, "/community");
      return json({ ok: true });
    }
    if (action === "submit-confession") {
      const body = cleanText(payload.body, 1000);
      if (body.length < 10) return json({ error: "Write at least 10 characters." }, 400);
      if (limited(2)) return json({ error: "Confession limit reached. Please try again later." }, 429);
      const [confession] = await db.insert(confessions).values({ submitterId: user.id, body, scope, collegeId }).returning({ id: confessions.id });
      await db.insert(moderationQueue).values({ confessionId: confession.id });
      return json({ ok: true }, 201);
    }
    if (action === "moderate-confession") {
      if (!isAdmin(user)) return json({ error: "Moderator access required." }, 403);
      const id = cleanText(payload.id, 40); const decision = payload.decision === "approve" ? "approved" : payload.decision === "reject" ? "rejected" : null;
      if (!decision) return json({ error: "Choose approve or reject." }, 400);
      const [item] = await db.select().from(confessions).where(eq(confessions.id, id)).limit(1);
      if (!item || item.status !== "pending" || !canManageScope(user, item.scope) || (item.scope === "college" && item.collegeId !== user.collegeId && user.role !== "admin")) return json({ error: "Pending submission not found." }, 404);
      await db.transaction(async (tx) => {
        await tx.update(confessions).set({ status: decision, moderatorId: user.id, reviewedAt: new Date() }).where(eq(confessions.id, id));
        await tx.update(moderationQueue).set({ status: decision, assignedTo: user.id, resolvedAt: new Date() }).where(eq(moderationQueue.confessionId, id));
        await tx.insert(campusNotifications).values({ userId: item.submitterId, type: "moderation", title: decision === "approved" ? "Confession approved" : "Confession not published", body: decision === "approved" ? "Your anonymous submission was approved." : "Your anonymous submission was not published.", href: "/community" });
      });
      return json({ ok: true });
    }
    if (action === "report") {
      const targetType = cleanText(payload.targetType, 20); const targetId = cleanText(payload.targetId, 40); const reason = cleanText(payload.reason, 300);
      if (!["post", "confession"].includes(targetType) || !targetId || !reason) return json({ error: "Invalid report." }, 400);
      if (limited(8)) return json({ error: "Report rate limit reached." }, 429);
      if (targetType === "post") { const [target] = await db.select().from(communityPosts).where(eq(communityPosts.id, targetId)).limit(1); if (!target || (target.scope === "college" && (!isVerified(user) || target.collegeId !== user.collegeId))) return json({ error: "Content not found." }, 404); }
      if (targetType === "confession") { const [target] = await db.select().from(confessions).where(and(eq(confessions.id, targetId), eq(confessions.status, "approved"))).limit(1); if (!target || (target.scope === "college" && (!isVerified(user) || target.collegeId !== user.collegeId))) return json({ error: "Content not found." }, 404); }
      const report = await db.insert(communityReports).values({ reporterId: user.id, targetType, targetId, reason }).onConflictDoNothing().returning({ id: communityReports.id });
      return report.length ? json({ ok: true }, 201) : json({ error: "You already reported this item." }, 409);
    }
    if (action === "moderate-report") {
      if (user.role !== "admin") return json({ error: "Platform administrator access required." }, 403);
      const id = cleanText(payload.id, 40);
      const decision = payload.decision === "remove" ? "remove" : payload.decision === "dismiss" ? "dismiss" : null;
      if (!decision) return json({ error: "Choose remove or dismiss." }, 400);
      const [report] = await db.select().from(communityReports).where(and(eq(communityReports.id, id), eq(communityReports.status, "open"))).limit(1);
      if (!report) return json({ error: "Open report not found." }, 404);
      if (decision === "remove") {
        if (report.targetType === "post") await db.delete(communityPosts).where(eq(communityPosts.id, report.targetId));
        if (report.targetType === "confession") {
          const [confession] = await db.select().from(confessions).where(eq(confessions.id, report.targetId)).limit(1);
          if (confession) {
            await db.update(confessions).set({ status: "removed", moderatorId: user.id, moderationNote: "Removed after report review.", reviewedAt: new Date() }).where(eq(confessions.id, confession.id));
            await notify(confession.submitterId, "moderation", "Confession removed", "A moderator removed your anonymous post after reviewing a report.", "/community");
          }
        }
      }
      await db.update(communityReports).set({ status: decision === "remove" ? "resolved" : "dismissed" }).where(eq(communityReports.id, report.id));
      return json({ ok: true });
    }
    if (action === "create-event") {
      if (!canManageScope(user, scope)) return json({ error: "Administrator access required for this community." }, 403);
      const title = cleanText(payload.title, 120); const description = cleanText(payload.description, 1500); const location = cleanText(payload.location, 180); const startsAt = new Date(String(payload.startsAt)); const limit = payload.limit ? Number(payload.limit) : null;
      if (!title || !description || !location || Number.isNaN(startsAt.getTime()) || startsAt <= new Date() || (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 10000))) return json({ error: "Check event details and choose a future date with a valid capacity." }, 400);
      const [event] = await db.insert(campusEvents).values({ creatorId: user.id, title, description, location, startsAt, registrationLimit: limit, category: cleanText(payload.category, 40) || "Campus", scope, collegeId }).returning();
      const recipients = scope === "college" ? await db.select({ id: users.id }).from(users).where(and(eq(users.collegeId, user!.collegeId!), eq(users.verification, "verified"))) : await db.select({ id: users.id }).from(users);
      if (recipients.length) await db.insert(campusNotifications).values(recipients.filter((recipient) => recipient.id !== user.id).map((recipient) => ({ userId: recipient.id, type: "event", title: "New campus event", body: event.title, href: "/community" })));
      return json({ id: event.id }, 201);
    }
    if (action === "edit-event" || action === "cancel-event") {
      const eventId = cleanText(payload.eventId, 40);
      const [event] = await db.select().from(campusEvents).where(eq(campusEvents.id, eventId)).limit(1);
      if (!event || !canManageScope(user, event.scope) || (event.scope === "college" && event.collegeId !== user.collegeId && user.role !== "admin")) return json({ error: "Event not found or access denied." }, 404);
      if (action === "cancel-event") {
        await db.update(campusEvents).set({ status: "cancelled" }).where(eq(campusEvents.id, event.id));
        const attendeeRows = await db.select({ userId: eventRegistrations.userId }).from(eventRegistrations).where(eq(eventRegistrations.eventId, event.id));
        if (attendeeRows.length) await db.insert(campusNotifications).values(attendeeRows.map(({ userId }) => ({ userId, type: "event", title: "Event cancelled", body: event.title, href: "/community" })));
        return json({ ok: true });
      }
      const title = cleanText(payload.title, 120);
      const description = cleanText(payload.description, 1500);
      const location = cleanText(payload.location, 180);
      const category = cleanText(payload.category, 40) || event.category;
      const startsAt = new Date(String(payload.startsAt));
      const limit = payload.limit === "" || payload.limit === null ? null : Number(payload.limit);
      if (!title || !description || !location || Number.isNaN(startsAt.getTime()) || startsAt <= new Date() || (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 10000))) return json({ error: "Check event details and choose a future date with a valid capacity." }, 400);
      await db.update(campusEvents).set({ title, description, location, category, startsAt, registrationLimit: limit }).where(eq(campusEvents.id, event.id));
      const attendeeRows = await db.select({ userId: eventRegistrations.userId }).from(eventRegistrations).where(eq(eventRegistrations.eventId, event.id));
      if (attendeeRows.length) await db.insert(campusNotifications).values(attendeeRows.filter(({ userId }) => userId !== user.id).map(({ userId }) => ({ userId, type: "event", title: "Event updated", body: title, href: "/events" })));
      return json({ ok: true });
    }
    if (action === "register-event" || action === "cancel-registration") {
      const eventId = cleanText(payload.eventId, 40);
      if (action === "cancel-registration") { await db.delete(eventRegistrations).where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.userId, user.id))); return json({ ok: true }); }
      const result = await db.transaction(async (tx) => {
        const [event] = await tx.select().from(campusEvents).where(eq(campusEvents.id, eventId)).for("update").limit(1);
        if (!event || event.status !== "published" || event.startsAt <= new Date() || (event.scope === "college" && (!isVerified(user) || event.collegeId !== user.collegeId))) return "missing";
        const [count] = await tx.select({ count: sql<number>`count(*)::int` }).from(eventRegistrations).where(eq(eventRegistrations.eventId, eventId));
        if (event.registrationLimit && count.count >= event.registrationLimit) return "full";
        const inserted = await tx.insert(eventRegistrations).values({ eventId, userId: user.id }).onConflictDoNothing().returning({ id: eventRegistrations.id });
        return inserted.length ? "ok" : "duplicate";
      });
      if (result !== "ok") return json({ error: result === "full" ? "This event is full." : result === "duplicate" ? "You are already registered." : "Event not available." }, result === "duplicate" ? 409 : 400);
      return json({ ok: true });
    }
    if (action === "read-notification" || action === "read-all") {
      if (action === "read-all") await db.update(campusNotifications).set({ readAt: new Date() }).where(and(eq(campusNotifications.userId, user.id), isNull(campusNotifications.readAt)));
      else await db.update(campusNotifications).set({ readAt: new Date() }).where(and(eq(campusNotifications.id, cleanText(payload.id, 40)), eq(campusNotifications.userId, user.id)));
      return json({ ok: true });
    }
    if (action === "create-announcement") {
      if (!canManageScope(user, scope)) return json({ error: "Administrator access required for this community." }, 403);
      const title = cleanText(payload.title, 120); const body = cleanText(payload.body, 1000);
      if (!title || !body) return json({ error: "Add an announcement title and message." }, 400);
      const [announcement] = await db.insert(campusAnnouncements).values({ authorId: user.id, scope, collegeId, title, body, pinned: payload.pinned === true ? "true" : "false" }).returning();
      const recipients = scope === "college" ? await db.select({ id: users.id }).from(users).where(and(eq(users.collegeId, user!.collegeId!), eq(users.verification, "verified"))) : await db.select({ id: users.id }).from(users);
      if (recipients.length) await db.insert(campusNotifications).values(recipients.filter((recipient) => recipient.id !== user.id).map((recipient) => ({ userId: recipient.id, type: "announcement", title: "Campus announcement", body: announcement.title, href: "/community" })));
      return json({ id: announcement.id }, 201);
    }
    return json({ error: "Unsupported community action." }, 400);
  } catch (error) {
    console.error("[community] request failed", error);
    return json({ error: "Could not complete that community action." }, 500);
  }
}
