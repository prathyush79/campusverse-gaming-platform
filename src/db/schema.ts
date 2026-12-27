import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  numeric,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ------------------------------ Colleges ------------------------------ */

export const colleges = pgTable("colleges", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  // institution e-mail domains that qualify for e-mail verification
  emailDomains: text("email_domains").array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const departments = pgTable(
  "departments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    collegeId: uuid("college_id")
      .notNull()
      .references(() => colleges.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [uniqueIndex("departments_college_name").on(t.collegeId, t.name)],
);

/* ------------------------------- Users -------------------------------- */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    username: text("username").notNull().unique(),
    displayName: text("display_name").notNull(),
    avatar: text("avatar").notNull().default("fox"),
    bio: text("bio").notNull().default(""),
    collegeId: uuid("college_id").references(() => colleges.id),
    departmentId: uuid("department_id").references(() => departments.id),
    // student | college_admin | admin
    role: text("role").notNull().default("student"),
    // unverified | pending | verified | rejected
    verification: text("verification").notNull().default("unverified"),
    verifyMethod: text("verify_method"),
    emailVerifyHash: text("email_verify_hash"),
    resetHash: text("reset_hash"),
    resetExpires: timestamp("reset_expires"),
    xp: integer("xp").notNull().default(0),
    chessRating: integer("chess_rating").notNull().default(1200),
    cricketRating: integer("cricket_rating").notNull().default(1200),
    chessRanked: integer("chess_ranked").notNull().default(0),
    cricketRanked: integer("cricket_ranked").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("users_college_idx").on(t.collegeId),
    uniqueIndex("users_one_platform_admin").on(t.role).where(sql`${t.role} = 'admin'`),
  ],
);

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

/* ------------------------------ Friends ------------------------------- */

export const friendships = pgTable(
  "friendships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    addresseeId: uuid("addressee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // pending | accepted
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("friendships_pair").on(t.requesterId, t.addresseeId)],
);

/* ------------------------------ Matches ------------------------------- */

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // chess | cricket
    game: text("game").notNull(),
    // computer | practice | quick | friend | room
    mode: text("mode").notNull(),
    // waiting | active | finished
    status: text("status").notNull().default("waiting"),
    ranked: boolean("ranked").notNull().default(false),
    collegeId: uuid("college_id").references(() => colleges.id),
    roomCode: text("room_code").unique(),
    player1Id: uuid("player1_id")
      .notNull()
      .references(() => users.id),
    player2Id: uuid("player2_id").references(() => users.id),
    computerLevel: text("computer_level"),
    config: jsonb("config").notNull().default(sql`'{}'::jsonb`),
    state: jsonb("state").notNull().default(sql`'{}'::jsonb`),
    version: integer("version").notNull().default(0),
    // p1 | p2 | draw
    result: text("result"),
    endReason: text("end_reason"),
    p1RatingChange: integer("p1_rating_change"),
    p2RatingChange: integer("p2_rating_change"),
    p1Xp: integer("p1_xp"),
    p2Xp: integer("p2_xp"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    startedAt: timestamp("started_at"),
    finishedAt: timestamp("finished_at"),
  },
  (t) => [
    index("matches_p1_idx").on(t.player1Id),
    index("matches_p2_idx").on(t.player2Id),
    index("matches_status_idx").on(t.status),
  ],
);

export const challenges = pgTable("challenges", {
  id: uuid("id").primaryKey().defaultRandom(),
  fromUserId: uuid("from_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  toUserId: uuid("to_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  game: text("game").notNull(),
  config: jsonb("config").notNull().default(sql`'{}'::jsonb`),
  // pending | accepted | declined | cancelled
  status: text("status").notNull().default("pending"),
  matchId: uuid("match_id").references(() => matches.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const matchQueue = pgTable("match_queue", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  game: text("game").notNull(),
  configKey: text("config_key").notNull(),
  collegeId: uuid("college_id").notNull(),
  matchId: uuid("match_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userAchievements = pgTable(
  "user_achievements",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    earnedAt: timestamp("earned_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

export type User = typeof users.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type College = typeof colleges.$inferSelect;

export * from "./community-schema";

/* -------------------------- Private auctions -------------------------- */
export const auctionRooms = pgTable("auction_rooms", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  hostId: uuid("host_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("waiting"),
  settings: jsonb("settings").notNull().default(sql`'{}'::jsonb`),
  state: jsonb("state").notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  startedAt: timestamp("started_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("auction_rooms_host_idx").on(t.hostId), index("auction_rooms_status_idx").on(t.status)]);

export const auctionMembers = pgTable("auction_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").notNull().references(() => auctionRooms.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  teamName: text("team_name").notNull(),
  teamColor: text("team_color").notNull().default("#ff7968"),\n  teamColorChosen: boolean("team_color_chosen").notNull().default(false),
  budgetRemaining: numeric("budget_remaining", { precision: 10, scale: 2, mode: "number" }).notNull().default(1000),
  squad: jsonb("squad").notNull().default(sql`'[]'::jsonb`),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("auction_members_room_user_unique").on(t.roomId, t.userId), index("auction_members_room_idx").on(t.roomId)]);

export const auctionBids = pgTable("auction_bids", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").notNull().references(() => auctionRooms.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => auctionMembers.id, { onDelete: "cascade" }),
  playerId: text("player_id").notNull(),
  amount: numeric("amount", { precision: 10, scale: 2, mode: "number" }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("auction_bids_room_created_idx").on(t.roomId, t.createdAt)]);


export const auctionChatMessages = pgTable("auction_chat_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  roomId: uuid("room_id").notNull().references(() => auctionRooms.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => auctionMembers.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("auction_chat_room_created_idx").on(t.roomId, t.createdAt)]);
