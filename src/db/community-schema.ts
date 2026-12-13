import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { colleges, users } from "@/db/schema";

export const communityPosts = pgTable("community_posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  scope: text("scope").notNull().default("global"),
  collegeId: uuid("college_id").references(() => colleges.id, { onDelete: "cascade" }),
  category: text("category").notNull().default("General"),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("community_posts_created_idx").on(t.createdAt), index("community_posts_scope_idx").on(t.scope, t.collegeId)]);

export const communityComments = pgTable("community_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: uuid("post_id").notNull().references(() => communityPosts.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("community_comments_post_idx").on(t.postId, t.createdAt)]);

export const communityReactions = pgTable("community_reactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: uuid("post_id").notNull().references(() => communityPosts.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reaction: text("reaction").notNull().default("like"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("community_reaction_once").on(t.postId, t.userId), index("community_reactions_post_idx").on(t.postId)]);

export const communityPolls = pgTable("community_polls", {
  id: uuid("id").primaryKey().defaultRandom(),
  authorId: uuid("author_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  scope: text("scope").notNull().default("global"),
  collegeId: uuid("college_id").references(() => colleges.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("community_polls_scope_idx").on(t.scope, t.collegeId), index("community_polls_created_idx").on(t.createdAt)]);

export const communityPollOptions = pgTable("community_poll_options", {
  id: uuid("id").primaryKey().defaultRandom(),
  pollId: uuid("poll_id").notNull().references(() => communityPolls.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  position: integer("position").notNull(),
}, (t) => [index("community_poll_options_poll_idx").on(t.pollId, t.position)]);

export const communityPollVotes = pgTable("community_poll_votes", {
  id: uuid("id").primaryKey().defaultRandom(),
  pollId: uuid("poll_id").notNull().references(() => communityPolls.id, { onDelete: "cascade" }),
  optionId: uuid("option_id").notNull().references(() => communityPollOptions.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("community_poll_vote_once").on(t.pollId, t.userId), index("community_poll_votes_poll_idx").on(t.pollId)]);

export const confessions = pgTable("confessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  submitterId: uuid("submitter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  scope: text("scope").notNull().default("global"),
  collegeId: uuid("college_id").references(() => colleges.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"),
  moderatorId: uuid("moderator_id").references(() => users.id, { onDelete: "set null" }),
  moderationNote: text("moderation_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
}, (t) => [index("confessions_public_idx").on(t.scope, t.collegeId, t.status, t.createdAt)]);

export const moderationQueue = pgTable("moderation_queue", {
  id: uuid("id").primaryKey().defaultRandom(),
  confessionId: uuid("confession_id").notNull().references(() => confessions.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"),
  assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
}, (t) => [uniqueIndex("moderation_queue_confession_once").on(t.confessionId), index("moderation_queue_status_idx").on(t.status, t.createdAt)]);

export const communityReports = pgTable("community_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterId: uuid("reporter_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  targetType: text("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("community_reports_status_idx").on(t.status, t.createdAt), uniqueIndex("community_report_once").on(t.reporterId, t.targetType, t.targetId)]);

export const campusEvents = pgTable("campus_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  creatorId: uuid("creator_id").notNull().references(() => users.id),
  scope: text("scope").notNull().default("college"),
  collegeId: uuid("college_id").references(() => colleges.id, { onDelete: "cascade" }),
  category: text("category").notNull().default("Campus"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  location: text("location").notNull(),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at"),
  registrationLimit: integer("registration_limit"),
  status: text("status").notNull().default("published"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("campus_events_scope_idx").on(t.scope, t.collegeId, t.startsAt)]);

export const eventRegistrations = pgTable("event_registrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => campusEvents.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("event_registration_once").on(t.eventId, t.userId), index("event_registrations_event_idx").on(t.eventId)]);

export const campusAnnouncements = pgTable("campus_announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  authorId: uuid("author_id").notNull().references(() => users.id),
  scope: text("scope").notNull().default("global"),
  collegeId: uuid("college_id").references(() => colleges.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  pinned: text("pinned").notNull().default("false"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("campus_announcements_scope_idx").on(t.scope, t.collegeId, t.createdAt)]);

export const campusNotifications = pgTable("campus_notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  href: text("href"),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("campus_notifications_user_idx").on(t.userId, t.createdAt), index("campus_notifications_unread_idx").on(t.userId, t.readAt)]);
