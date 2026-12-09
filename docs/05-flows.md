# 05 · Flows

## Auth: sign up / login

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant A as API
  participant DB as Postgres
  C->>A: POST /auth/login {email, password}
  A->>DB: SELECT user WHERE lower(email)=…
  A->>A: scrypt verify (timing-safe compare)
  alt wrong email or password
    A-->>C: 401 INVALID_CREDENTIALS (same message for both)
  else ok
    A->>A: refresh = sessionId + "." + 32 random bytes
    A->>DB: INSERT session (sha256(secret), expires_at = +30d)
    A->>A: access = JWT {sub, role}, 15 min
    A-->>C: accessToken + refreshToken (body for native, httpOnly cookie for web)
  end
```

## Auth: refresh with rotation (and stolen-token detection)

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant A as API
  participant DB as Postgres
  Note over C: API returns 401 → access token expired
  C->>A: POST /auth/refresh {sessionId.secret}
  A->>DB: SELECT session BY id
  alt session missing / revoked / expired
    A-->>C: 401 → client goes to login screen
  else hash(secret) ≠ stored hash
    Note over A: old token reused → probably stolen
    A->>DB: UPDATE session SET revoked_at = now()
    A-->>C: 401
  else valid
    A->>DB: UPDATE session SET refresh_token_hash = hash(newSecret)
    A-->>C: new accessToken + new refreshToken
    C->>A: retry original request
  end
```

`packages/api-client` does the "401 → refresh once → retry" automatically, so no app reimplements it (DRY).

## Join a game

```mermaid
sequenceDiagram
  autonumber
  participant C as Player
  participant A as API
  participant DB as Postgres
  participant R as Room conv:<id>
  C->>A: POST /games/:id/join
  A->>DB: BEGIN; SELECT game FOR UPDATE
  A->>DB: count(members) < max_players ?
  alt full
    A-->>C: 409 GAME_FULL
  else slot free
    A->>DB: INSERT conversation_members (role=player)
    A->>DB: if now full → UPDATE games SET status='full'; COMMIT
    A->>R: socketsJoin + emit game:updated
    A-->>C: 200 { game }
  end
```

`SELECT … FOR UPDATE` locks the game row, so two players racing for the last slot can't both get it.

## Send message → realtime + push

```mermaid
sequenceDiagram
  autonumber
  participant S as Sender
  participant A as API (Socket.IO)
  participant DB as Postgres
  participant O as Online members
  participant P as Push sender
  participant X as Expo Push / Web Push
  participant F as Offline members
  S->>A: message:send {conversationId, clientId, body}
  A->>A: validate (Zod) + is sender a member?
  A->>DB: INSERT message ON CONFLICT (sender_id, client_id) DO NOTHING
  A-->>S: ack {ok, message}  (optimistic bubble → confirmed)
  A->>O: emit message:new to room conv:<id>
  A->>P: members with 0 connected sockets
  P->>DB: SELECT push_tokens WHERE user_id IN (…)
  P->>X: batch send (title = game, body = "Ana: may extra paddle ako")
  X-->>F: push notification
  X-->>P: receipts. Invalid token (DeviceNotRegistered / 410)
  P->>DB: DELETE invalid push_tokens
```

Push sending runs **after** the ack, in the same process (fire-and-forget with error logging), so a slow push provider never delays the chat.
`ponytail:` in-process, no queue. Add a job queue (BullMQ / pg-boss) when push volume or retries need it.

## Game reminder (push 60 min before)

```mermaid
sequenceDiagram
  autonumber
  participant J as Reminder job (every 1 min)
  participant DB as Postgres
  participant P as Push sender
  J->>DB: UPDATE games SET reminder_sent_at=now()<br/>WHERE status IN ('open','full') AND reminder_sent_at IS NULL<br/>AND starts_at <= now() + 60 min RETURNING *
  J->>P: for each game → push all members "Game at 6:00 PM, Court 3"
```

`UPDATE … RETURNING` claims the games and marks them in one statement, so no game gets reminded twice.
