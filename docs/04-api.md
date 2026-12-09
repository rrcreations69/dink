# 04 · API outline

Base URL: `https://<api-host>/v1`. JSON in, JSON out. Request bodies are validated with the Zod schemas from `packages/shared`, the same ones the client forms use.

**Auth header:** `Authorization: Bearer <accessToken>` on everything except `/auth/*` and `/health`.

**Error shape (all endpoints):**

```json
{ "error": { "code": "GAME_FULL", "message": "This game has no slots left" } }
```

## REST endpoints

### Auth

| Method | Path            | Body                                           | Returns                                    |
| ------ | --------------- | ---------------------------------------------- | ------------------------------------------ |
| POST   | `/auth/signup`  | `{ email, password, displayName, skillLevel }` | `{ user, accessToken, refreshToken? }`     |
| POST   | `/auth/login`   | `{ email, password }`                          | `{ user, accessToken, refreshToken? }`     |
| POST   | `/auth/refresh` | `{ refreshToken? }` (or cookie)                | `{ accessToken, refreshToken? }` (rotated) |
| POST   | `/auth/logout`  | —                                              | `204`, revokes the current session         |
| GET    | `/me`           | —                                              | `{ user }`                                 |

> Native apps send `X-Client: native` and get `refreshToken` in the body (stored in SecureStore). Web and desktop get it as an `httpOnly; Secure; SameSite=None` cookie instead, so page scripts can never read it.
> `/auth/*` is rate-limited (e.g. 10 req/min per IP).

### Games

| Method | Path                          | Notes                                                                                         |
| ------ | ----------------------------- | --------------------------------------------------------------------------------------------- |
| GET    | `/games?from=&skill=&cursor=` | Upcoming open games, ordered by `starts_at`                                                   |
| POST   | `/games`                      | Create a game. The creator becomes host, and the game chat is created in the same transaction |
| GET    | `/games/:id`                  | Game + players                                                                                |
| PATCH  | `/games/:id`                  | Host only: edit or cancel (`status: 'cancelled'` → push to players)                           |
| POST   | `/games/:id/join`             | `409 GAME_FULL` if no slots. Adds the user to the game conversation                           |
| POST   | `/games/:id/leave`            | Removes membership. The host can't leave (cancel instead)                                     |
| GET    | `/me/games`                   | Games I host or joined                                                                        |

### Conversations & messages

| Method | Path                                               | Notes                                                         |
| ------ | -------------------------------------------------- | ------------------------------------------------------------- |
| GET    | `/conversations`                                   | My chats with last message + unread count                     |
| GET    | `/conversations/:id/messages?before=<id>&limit=50` | Keyset pagination (newest first)                              |
| POST   | `/conversations/:id/messages`                      | Fallback send over HTTP (same logic as the WS `message:send`) |

### Push & health

| Method | Path                  | Notes                                                                       |
| ------ | --------------------- | --------------------------------------------------------------------------- |
| POST   | `/push-tokens`        | `{ platform, token, webKeys? }`, upsert by token                            |
| DELETE | `/push-tokens/:token` | On logout                                                                   |
| GET    | `/health`             | `200 { status: "ok", db: "ok", uptime }`, or `503` if the DB is unreachable |

## WebSocket events (Socket.IO)

Connect with `io(url, { auth: { token: accessToken } })`. The server verifies the JWT in the handshake and rejects invalid tokens with `connect_error: UNAUTHORIZED`.
On connect, the server auto-joins the socket to room `user:<id>` plus `conv:<id>` for every conversation the user belongs to.

Event names live in `packages/shared` (`Events.*`), so client and server can't drift. Format: `entity:action`.

### Client → Server

| Event          | Payload                              | Ack                                               |
| -------------- | ------------------------------------ | ------------------------------------------------- |
| `message:send` | `{ conversationId, clientId, body }` | `{ ok: true, message }` or `{ ok: false, error }` |
| `typing:start` | `{ conversationId }`                 | —                                                 |
| `typing:stop`  | `{ conversationId }`                 | —                                                 |
| `message:read` | `{ conversationId, messageId }`      | —                                                 |

### Server → Client

| Event             | Payload                                 | Sent to                                                  |
| ----------------- | --------------------------------------- | -------------------------------------------------------- |
| `message:new`     | `{ message }`                           | room `conv:<id>`                                         |
| `typing:update`   | `{ conversationId, userId, isTyping }`  | room `conv:<id>`, except the sender                      |
| `presence:update` | `{ userId, online }`                    | rooms of conversations the user is in                    |
| `message:read`    | `{ conversationId, userId, messageId }` | room `conv:<id>`                                         |
| `game:updated`    | `{ game }`                              | room `conv:<id>` (player joined/left, edited, cancelled) |

**Typing:** the client sends `typing:start` while typing (throttled to 1 every 3 s). The server auto-expires typing after 5 s without a refresh, so a crashed client never leaves "typing…" stuck.

**Presence:** online = the user has ≥ 1 connected socket (per-user socket count kept in memory). It covers multiple devices, so closing the laptop doesn't mark you offline while your phone is still connected.
