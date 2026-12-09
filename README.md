# Dink 🏓: pickleball pickup games

Post a game (court, time, skill level, slots), others join, and every game gets its own **live chat**. Players get a **push reminder** before the game starts.
One TypeScript monorepo → **API, web, iOS, Android and desktop** builds.

> Hackathon Part 1 is architecture & planning. The scaffold below builds every app as a hello world. No feature code yet, by design.

## Docs

| #   | Doc                                             | What's inside                                                                   |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------- |
| 1   | [Architecture](docs/01-architecture.md)         | System diagram: clients, API, realtime, DB, push, monitoring                    |
| 2   | [Tech stack](docs/02-tech-stack.md)             | Choice per layer + why + the alternative we didn't pick · **₱0 cost**           |
| 3   | [Database](docs/03-database.md)                 | ERD, tables, indexes, how it scales with messages                               |
| 4   | [API](docs/04-api.md)                           | REST endpoints + WebSocket events                                               |
| 5   | [Flows](docs/05-flows.md)                       | Sequence diagrams: auth, refresh rotation, join game, message + push, reminders |
| 6   | [Monitoring](docs/06-monitoring.md)             | What we log, where errors show up, how we know it's down                        |
| 7   | [Folder structure](docs/07-folder-structure.md) | Monorepo layout, the six builds, naming conventions                             |

## Design principles, applied

- **KISS:** one API process serves REST + WebSocket + push. One Expo codebase serves iOS, Android and web. Desktop wraps the web build.
- **DRY:** validation, types, event names (`packages/shared`), API client (`packages/api-client`), UI (`packages/ui`) and DB schema (`packages/db`) are each written once.
- **YAGNI:** no microservices, no queue, no Redis, no separate web app. Each doc lists the trigger for when to add them.
- **Separation of concerns:** UI in `apps/mobile` + `packages/ui`, business logic in `apps/api`, data access in `packages/db`.
- **Consistency:** one `biome.json` (lint + format), one `tsconfig.base.json`, naming rules in [doc 7](docs/07-folder-structure.md#conventions).

## Run it

Needs **Node ≥ 22.18** (24 recommended).

```bash
npm install
npm run dev:api        # API on http://localhost:4000  → try /health
npm run dev:app        # Expo: press w (web), a (Android), or scan the QR with Expo Go (iOS/Android)
```

| Command                            | Does                                                                   |
| ---------------------------------- | ---------------------------------------------------------------------- |
| `npm run build`                    | Typechecks API + packages, exports the web build to `apps/mobile/dist` |
| `npm run build:desktop`            | Desktop installer (needs Rust, see below)                              |
| `npm run generate -w @dink/db`     | SQL migration from `packages/db/src/schema.ts`                         |
| `npm run check` / `npm run format` | Lint + format (Biome)                                                  |
| `npm run typecheck`                | TypeScript across every workspace                                      |

**CI** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) builds everything on every push: lint, typecheck, web, **Windows + macOS desktop**, **Android APK**, **iOS simulator build**. The build outputs are downloadable from each run.

### Optional local tools

| To build locally | Install                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop          | [Rust](https://rustup.rs) + Visual Studio C++ Build Tools (Windows). See [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) |
| Android          | Android Studio (SDK + emulator) + JDK 17                                                                                                  |
| iOS              | A Mac with Xcode, or use Expo Go on an iPhone                                                                                             |

## Cost: ₱0

Neon (Postgres), Render (API + WebSocket), Cloudflare Pages (web), Expo Push, Web Push, Sentry, UptimeRobot and GitHub Actions all have free tiers.
The only paid item is the **Apple Developer Program ($99/yr)**, needed for iOS push + App Store. See [doc 2](docs/02-tech-stack.md#cost-0).
