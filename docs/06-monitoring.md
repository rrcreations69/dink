# 06 · Monitoring

Three questions, three answers:

| Question       | Answer                           | Tool                        |
| -------------- | -------------------------------- | --------------------------- |
| What happened? | Structured logs                  | pino → Render log viewer    |
| What broke?    | Error tracking with stack traces | Sentry (API + every client) |
| Is it down?    | External health check + alerts   | `/health` + UptimeRobot     |

## 1. Logs (what we log)

Fastify's built-in **pino** writes one JSON line per event to stdout. Render captures stdout and shows it searchable in its dashboard.

| Event                                           | Level       | Fields                                                 |
| ----------------------------------------------- | ----------- | ------------------------------------------------------ |
| Every HTTP request                              | info        | `reqId, method, url, statusCode, responseTime, userId` |
| Auth: login ok / failed, refresh reuse detected | info / warn | `userId` or `email hash`, `ip`, `reason`               |
| Socket connect / disconnect                     | info        | `userId, socketId, transport`                          |
| Message sent                                    | debug       | `conversationId, messageId` (**never the body**)       |
| Push sent / failed / token removed              | info / warn | `userId, platform, provider error code`                |
| Reminder job run                                | info        | `gamesClaimed, durationMs`                             |
| Unhandled error                                 | error       | full error + `reqId` (also goes to Sentry)             |

**Never logged:** passwords, tokens, message bodies, full emails (pino `redact` config enforces this).
`reqId` is returned in the `x-request-id` header, so a user's bug report can be matched to the exact log line.

## 2. Errors (where we see them)

**Sentry** free plan, one project per surface:

- `api`: `@sentry/node`, catches unhandled errors in REST handlers, socket handlers and the reminder job.
- `mobile`: `@sentry/react-native`, which covers iOS + Android + web (one Expo codebase). Tagged with `platform`.
- `desktop`: uses the web build, so it reports to the same project tagged `platform=desktop`.

Each error comes with: stack trace (source maps uploaded in CI), release version, user id (no PII), and the breadcrumbs that led to it.
Alerts: Sentry emails us on the **first occurrence** of a new error and on spikes.

## 3. Uptime (how we know it's down)

`GET /health` →

```json
{ "status": "ok", "db": "ok", "uptime": 12345, "version": "0.1.0" }
```

- It runs `SELECT 1` against Postgres with a 2 s timeout. If that fails → **503** + `db: "down"`.
- **UptimeRobot** hits it every 5 minutes and emails or pushes us after 2 consecutive failures.
- Bonus: the ping also keeps the free Render instance from sleeping, so the reminder job keeps running.
- A public **status page** comes free with UptimeRobot.

## Upgrade path (YAGNI for now)

| When                                          | Add                                                     |
| --------------------------------------------- | ------------------------------------------------------- |
| Need dashboards (latency p95, active sockets) | OpenTelemetry → Grafana Cloud free tier                 |
| Logs needed longer than Render keeps them     | Ship pino to Better Stack / Axiom (free tiers)          |
| Multiple API instances                        | Per-instance health + Redis adapter health in `/health` |
