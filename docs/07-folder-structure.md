# 07 · Monorepo structure & conventions

```
dink/
├─ apps/                      # things we deploy / ship (one build each)
│  ├─ api/                    # BE: Fastify REST + Socket.IO + push + reminder job
│  ├─ mobile/                 # FE: Expo → iOS build, Android build, Web build
│  └─ desktop/                # Desktop: Tauri shell, packages mobile's web build
├─ packages/                  # shared code, never deployed on its own
│  ├─ shared/                 # Zod schemas, types, socket event names
│  ├─ api-client/             # typed fetch + socket wrapper used by every client
│  ├─ ui/                     # shared React Native components + theme tokens
│  └─ db/                     # DB: Drizzle schema + generated SQL migrations
├─ docs/                      # this folder
├─ .github/workflows/ci.yml   # builds every app on every push
├─ biome.json                 # ONE lint + format config for the whole repo
├─ tsconfig.base.json         # ONE TypeScript config, every package extends it
└─ package.json               # npm workspaces + root scripts
```

## Why this shape

| Rule                                              | Why                                                                                                                                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/` = deployables, `packages/` = shared code  | You can tell at a glance what ships and what's reused.                                                                                                                                   |
| Each requirement has an obvious home              | BE → `apps/api`, DB → `packages/db`, FE web/iOS/Android → `apps/mobile`, desktop → `apps/desktop`.                                                                                       |
| **No `apps/web`**                                 | The Expo app already produces the web build. A separate web app would duplicate every screen (DRY). The web build is still a **separate build artifact** (`expo export --platform web`). |
| `packages/db` is used **only** by `apps/api`      | Clients never touch the DB layer. Data access stays behind the API (separation of concerns).                                                                                             |
| Packages export TypeScript source (no build step) | Metro (Expo) and Node 24 both run TS directly. No `dist/` to rebuild, no build-order problems.                                                                                           |
| No `packages/config`                              | One `biome.json` + one `tsconfig.base.json` at the root is enough. A package for 2 files is YAGNI.                                                                                       |

## The six builds

| Build   | Command                                                                  | Output                                 |
| ------- | ------------------------------------------------------------------------ | -------------------------------------- |
| BE      | `npm run build -w @dink/api` (typecheck) · runs with `node src/index.ts` | Node service                           |
| DB      | `npm run generate -w @dink/db`                                           | `packages/db/drizzle/*.sql` migrations |
| FE web  | `npm run build -w @dink/mobile`                                          | `apps/mobile/dist/` static site        |
| Android | `expo prebuild` + `gradlew assembleDebug` (CI) or EAS Build              | `.apk` / `.aab`                        |
| iOS     | `expo prebuild` + `xcodebuild` (CI, macOS) or EAS Build                  | `.app` (simulator) / `.ipa`            |
| Desktop | `npm run build:desktop`                                                  | `.msi` / `.exe` / `.dmg`               |

## Conventions

| Thing                 | Convention                               | Example                                     |
| --------------------- | ---------------------------------------- | ------------------------------------------- |
| Packages              | `@dink/<name>`                           | `@dink/shared`                              |
| Files                 | kebab-case, components PascalCase        | `api-client`, `GameCard.tsx`                |
| TS variables / fields | camelCase                                | `startsAt`                                  |
| DB tables / columns   | snake_case, tables plural                | `conversation_members.last_read_message_id` |
| API paths             | plural nouns, kebab-case                 | `/push-tokens`, `/games/:id/join`           |
| Socket events         | `entity:action`                          | `message:new`, `typing:start`               |
| Errors                | `SCREAMING_SNAKE` code                   | `GAME_FULL`                                 |
| Lint / format         | Biome, 2 spaces, single quotes, 110 cols | `npm run check` / `npm run format`          |
