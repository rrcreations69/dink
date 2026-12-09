// Source of truth for the database. TS fields are camelCase; drizzle.config `casing: 'snake_case'`
// maps them to snake_case columns. See docs/03-database.md for the why behind each index.
import { sql } from 'drizzle-orm';
import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const tz = () => timestamp({ withTimezone: true });
const createdAt = () => tz().notNull().defaultNow();

export const userRole = pgEnum('user_role', ['user', 'admin']);
export const skillLevel = pgEnum('skill_level', ['beginner', 'intermediate', 'advanced']);
export const gameStatus = pgEnum('game_status', ['open', 'full', 'cancelled', 'done']);
export const conversationType = pgEnum('conversation_type', ['game', 'direct']);
export const memberRole = pgEnum('member_role', ['host', 'player']);
export const pushPlatform = pgEnum('push_platform', ['ios', 'android', 'web']);

export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey().defaultRandom(),
    email: text().notNull(),
    passwordHash: text().notNull(),
    displayName: text().notNull(),
    skillLevel: skillLevel().notNull().default('beginner'),
    role: userRole().notNull().default('user'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('users_email_lower_uq').on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    refreshTokenHash: text().notNull(),
    userAgent: text(),
    expiresAt: tz().notNull(),
    revokedAt: tz(),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const games = pgTable(
  'games',
  {
    id: uuid().primaryKey().defaultRandom(),
    hostId: uuid()
      .notNull()
      .references(() => users.id),
    title: text().notNull(),
    venueName: text().notNull(),
    venueAddress: text(),
    startsAt: tz().notNull(),
    durationMin: integer().notNull().default(90),
    skillLevel: skillLevel().notNull(),
    maxPlayers: integer().notNull().default(4),
    status: gameStatus().notNull().default('open'),
    reminderSentAt: tz(),
    createdAt: createdAt(),
  },
  (t) => [
    index('games_open_starts_at_idx').on(t.startsAt).where(sql`${t.status} = 'open'`),
    index('games_host_idx').on(t.hostId),
  ],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid().primaryKey().defaultRandom(),
    type: conversationType().notNull(),
    gameId: uuid().references(() => games.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('conversations_game_uq').on(t.gameId)],
);

export const conversationMembers = pgTable(
  'conversation_members',
  {
    conversationId: uuid()
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: memberRole().notNull().default('player'),
    lastReadMessageId: bigint({ mode: 'number' }),
    joinedAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.conversationId, t.userId] }),
    index('conversation_members_user_idx').on(t.userId),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: bigint({ mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    conversationId: uuid()
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: uuid()
      .notNull()
      .references(() => users.id),
    clientId: uuid().notNull(),
    body: text().notNull(),
    createdAt: createdAt(),
    editedAt: tz(),
    deletedAt: tz(),
  },
  (t) => [
    index('messages_conversation_id_idx').on(t.conversationId, t.id.desc()),
    uniqueIndex('messages_sender_client_uq').on(t.senderId, t.clientId),
  ],
);

export const pushTokens = pgTable(
  'push_tokens',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    platform: pushPlatform().notNull(),
    token: text().notNull(),
    webKeys: jsonb().$type<{ p256dh: string; auth: string }>(),
    lastSeenAt: createdAt(),
  },
  (t) => [uniqueIndex('push_tokens_token_uq').on(t.token), index('push_tokens_user_idx').on(t.userId)],
);
