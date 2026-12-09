# 01 · Architecture

**Dink** is a pickleball pickup game finder. A player posts a game (court, time, skill level, slots), others join, and every game gets its own live chat. Players get a push reminder before the game starts.

## System diagram

```mermaid
flowchart LR
  subgraph Clients["Clients (one Expo codebase)"]
    W["Web<br/>expo export → static site"]
    M["iOS / Android<br/>Expo native build"]
    D["Desktop<br/>Tauri shell around the web build"]
  end

  subgraph API["apps/api — ONE Node process"]
    R["REST<br/>Fastify"]
    S["Realtime<br/>Socket.IO"]
    P["Push sender"]
    J["Reminder job<br/>(1-min interval)"]
  end

  DB[("PostgreSQL<br/>Neon")]
  EP["Expo Push Service<br/>→ APNs / FCM"]
  WP["Web Push (VAPID)<br/>→ browser push service"]
  SE["Sentry<br/>errors (all apps + API)"]
  UP["UptimeRobot<br/>pings /health"]
  LG["Render log viewer<br/>pino JSON logs"]

  W & M & D -- "HTTPS / JSON<br/>Bearer JWT" --> R
  W & M & D <-- "WSS<br/>JWT in handshake" --> S
  R & S & J --> DB
  S -- "new message,<br/>offline members" --> P
  J -- "game in 60 min" --> P
  P --> EP --> M
  P --> WP --> W
  API -. errors .-> SE
  Clients -. errors .-> SE
  API -. stdout .-> LG
  UP -- "GET /health every 5 min" --> R
```

## How the pieces talk

| From → To           | Protocol              | What travels                                                               |
| ------------------- | --------------------- | -------------------------------------------------------------------------- |
| Client → REST       | HTTPS JSON            | Auth, games CRUD, message history (paginated), push token registration     |
| Client ↔ Realtime   | WebSocket (Socket.IO) | New messages, typing, presence, read receipts                              |
| API → DB            | Postgres wire (TLS)   | All persistent data. Presence/typing is **not** stored, it stays in memory |
| API → Expo Push     | HTTPS                 | Native push (Expo forwards to APNs/FCM)                                    |
| API → Web Push      | HTTPS (VAPID-signed)  | Browser push to the subscription endpoint                                  |
| Everything → Sentry | HTTPS                 | Uncaught errors + stack traces, tagged by app/platform                     |
| UptimeRobot → API   | HTTPS                 | `GET /health` every 5 min, alerts by email when it fails                   |

## Why one API process (KISS)

REST, WebSocket, push sending and the reminder job all run in **one Node process**:

- One deploy, one log stream, one auth middleware shared by REST and WS.
- At hackathon scale (hundreds to low thousands of concurrent users) one Node process handles this easily.
- **Upgrade path, only when needed:** run 2+ instances → add the Socket.IO Redis adapter (fan-out between instances) and move the reminder job to `pg_cron` or a queue so it doesn't fire twice. Nothing in the code layout has to change for that.

## Where things live (separation of concerns)

| Concern                                                     | Location                                                    |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| UI (screens, components)                                    | `apps/mobile` (screens) + `packages/ui` (shared components) |
| Business logic (rules: game full? can this user post here?) | `apps/api/src/*` services                                   |
| Data access (tables, queries)                               | `packages/db` (Drizzle schema), used only by `apps/api`     |
| Contracts (types, validation, event names)                  | `packages/shared`, used by **everyone**                     |
| Talking to the API                                          | `packages/api-client`, used by every client app             |
