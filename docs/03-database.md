# 03 · Database

PostgreSQL. The source of truth is [`packages/db/src/schema.ts`](../packages/db/src/schema.ts) (Drizzle). The generated SQL lives in [`packages/db/drizzle/`](../packages/db/drizzle/).

Naming: tables are `snake_case` plural, columns are `snake_case`, and TypeScript fields are `camelCase` (Drizzle maps them).

## ERD

```mermaid
erDiagram
  users ||--o{ sessions : "logs in with"
  users ||--o{ push_tokens : "receives push on"
  users ||--o{ games : hosts
  users ||--o{ conversation_members : "is member of"
  users ||--o{ messages : sends
  games ||--o| conversations : "has chat"
  conversations ||--o{ conversation_members : has
  conversations ||--o{ messages : contains

  users {
    uuid id PK
    text email "unique (lower)"
    text password_hash
    text display_name
    skill_level skill_level
    user_role role "user | admin"
    timestamptz created_at
  }
  sessions {
    uuid id PK
    uuid user_id FK
    text refresh_token_hash
    text user_agent
    timestamptz expires_at
    timestamptz revoked_at
    timestamptz created_at
  }
  games {
    uuid id PK
    uuid host_id FK
    text title
    text venue_name
    text venue_address
    timestamptz starts_at
    int duration_min
    skill_level skill_level
    int max_players
    game_status status "open | full | cancelled | done"
    timestamptz reminder_sent_at
    timestamptz created_at
  }
  conversations {
    uuid id PK
    conversation_type type "game | direct"
    uuid game_id FK "unique, null for direct"
    timestamptz created_at
  }
  conversation_members {
    uuid conversation_id PK,FK
    uuid user_id PK,FK
    member_role role "host | player"
    bigint last_read_message_id
    timestamptz joined_at
  }
  messages {
    bigint id PK "identity"
    uuid conversation_id FK
    uuid sender_id FK
    uuid client_id "idempotency key"
    text body
    timestamptz created_at
    timestamptz edited_at
    timestamptz deleted_at
  }
  push_tokens {
    uuid id PK
    uuid user_id FK
    push_platform platform "ios | android | web"
    text token "unique, Expo token or web endpoint"
    jsonb web_keys "p256dh + auth, web only"
    timestamptz last_seen_at
  }
```

## Key design decisions

| Decision                                                                                  | Why                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Joining a game = joining its conversation.** There is no separate `game_players` table. | DRY: the member list _is_ the player list. Host = `role = 'host'`. "Game full" = `count(members) >= max_players`, checked in a transaction.                                          |
| `conversations.type` supports `direct` too                                                | Player-to-player DMs reuse the same tables, so no new schema is needed later.                                                                                                        |
| `messages.id` is **bigint identity**, not a UUID                                          | Strictly increasing per insert, so it doubles as the pagination cursor. It's 8 bytes vs 16, which makes a smaller index.                                                             |
| `messages.client_id` + unique `(sender_id, client_id)`                                    | The client generates the id before sending. If the network retries, the insert is a no-op, so there are no duplicate messages. It also matches optimistic UI bubbles to server rows. |
| `last_read_message_id` on members                                                         | Unread count = `count(messages where id > last_read)`. That's one integer per member, not a per-message read table.                                                                  |
| Soft delete (`deleted_at`) on messages                                                    | "Message deleted" placeholder in chat, keeps reply/cursor order intact.                                                                                                              |
| **Presence & typing are not in the DB**                                                   | They change every second and are worthless after a minute. They live in API memory (Socket.IO).                                                                                      |
| Refresh tokens stored as **sha256 hash**                                                  | A DB leak doesn't leak usable tokens.                                                                                                                                                |
| `reminder_sent_at` on games                                                               | The reminder job sets it so each game is notified exactly once.                                                                                                                      |

## Indexes

| Table                | Index                               | Serves                                                         |
| -------------------- | ----------------------------------- | -------------------------------------------------------------- |
| users                | `unique (lower(email))`             | Login lookup, case-insensitive uniqueness                      |
| sessions             | `(user_id)`                         | "Log out all devices"                                          |
| games                | `(starts_at) where status = 'open'` | Main "upcoming open games" feed (partial index keeps it small) |
| games                | `(host_id)`                         | "My hosted games"                                              |
| conversations        | `unique (game_id)`                  | Game → chat lookup, one chat per game                          |
| conversation_members | `PK (conversation_id, user_id)`     | Membership check on every message send                         |
| conversation_members | `(user_id)`                         | "My games / my chats" list                                     |
| messages             | `(conversation_id, id desc)`        | Load latest N messages + scroll back (keyset)                  |
| messages             | `unique (sender_id, client_id)`     | Idempotent send                                                |
| push_tokens          | `unique (token)`                    | Upsert on register, delete on invalid                          |
| push_tokens          | `(user_id)`                         | Find a user's devices when sending push                        |

## Can it handle lots of messages?

- **Rough estimate:** 1,000 games/day × 60 messages = 60k/day, or about 22M/year.
- History uses **keyset pagination**: `WHERE conversation_id = $1 AND id < $cursor ORDER BY id DESC LIMIT 50`. That's an index range scan, so it's equally fast on page 1 and page 1,000. OFFSET gets slower the deeper you go, which is why we don't use it.
- Postgres handles tens of millions of rows with this index comfortably on a small instance.
- **When it's needed (not now, YAGNI):** partition `messages` by month (`created_at`) past ~100M rows, and add a read replica for history reads.
