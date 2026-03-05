# secret-set

MVP for SpinBerry built on Nuxt. Backend API is exposed via `/api/v1/*` with pluggable persistence:
- `memory` (default for fast local/e2e)
- `prisma` (Postgres)

## Local (without Docker)
```bash
bun install
bun run dev
```

## E2E
```bash
bun run test:e2e:install
bun run test:e2e
```

## Prisma + Postgres (local)
1. Copy envs:
```bash
cp .env.example .env
```
2. Start Postgres:
```bash
docker compose up -d postgres
```
3. Generate client and apply migrations:
```bash
bun run prisma:generate
bun run prisma:migrate:dev
bun run prisma:seed
```
4. Start app in prisma mode:
```bash
bun run dev:prisma
```

## Better Auth mode (Google/GitHub)
1. Set envs in `.env`:
```bash
AUTH_PROVIDER=better-auth
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=<32+ chars>
OAUTH_GOOGLE_CLIENT_ID=<...>
OAUTH_GOOGLE_CLIENT_SECRET=<...>
OAUTH_GITHUB_CLIENT_ID=<...>
OAUTH_GITHUB_CLIENT_SECRET=<...>
```
2. Apply migrations + seed:
```bash
bun run prisma:migrate:dev
bun run prisma:seed
```
3. Run app:
```bash
bun run dev:prisma
```

## AB flags (mock)
- Endpoint: `GET /api/v1/ab/flags?keys=flag_a,flag_b`
- Current mock defaults:
  - `spin_button_variant=primary`
  - `spin_blink_enabled=true`
  - `spin_animation_speed_ms=800`

## Reliability guards
- Critical operations with `Idempotency-Key`:
  - `POST /api/v1/spins`
  - `POST /api/v1/wallet/topups`
  - `POST /api/v1/wallet/topups/:id/confirm`
  - `POST /api/v1/gifts/redeem`
- Mock anti-fraud checks are enabled by default:
  - `ANTI_FRAUD_ENABLED=true`
  - `ANTI_FRAUD_MAX_TOPUP_MINOR=3000000`
  - `ANTI_FRAUD_MAX_SPIN_ITEMS=20`
  - `ANTI_FRAUD_MAX_GIFT_REDEEMS_PER_MINUTE=20`

## File storage (local + S3)
- Upload endpoint (seller/admin): `POST /api/v1/files/upload`
- Body: `{ "filename": string, "contentBase64": string, "contentType"?: string }`
- Local mode returns public URL under: `/api/v1/files/<key>`
- Env:
  - `STORAGE_PROVIDER=local|s3`
  - `STORAGE_LOCAL_DIR=.data/uploads`
  - `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`
  - `S3_FORCE_PATH_STYLE=true|false`
  - `S3_PUBLIC_BASE_URL` (optional public CDN/base URL)

## Docker run
Build image:
```bash
docker build -t secret-set:dev --target dev .
```
Run container (app only):
```bash
docker run --rm -p 3000:3000 --env-file .env secret-set:dev
```

## Docker Compose (app + postgres)
Start stack:
```bash
cp .env.example .env
docker compose up --build -d
```
Logs:
```bash
docker compose logs -f app
```
Stop:
```bash
docker compose down
```

Prod profile:
```bash
docker compose --profile prod up --build -d app-prod postgres
```

## NPM scripts
- `bun run docker:up`
- `bun run docker:down`
- `bun run docker:logs`
- `bun run lint`

## UI workflow (shadcn-vue)
- Add UI components only via CLI:
  - `bunx --bun shadcn-vue@latest add <component>`
- Current source of truth for UI kit:
  - `app/components/ui/*`
- Do not keep duplicated uikit folders.

## Core architecture guard
- `app/*` must not import `core/*` directly.
- Allowed integration boundary: Nuxt plugin + registry (`core/registry`).
- Enforced by ESLint rule `no-restricted-imports` in `eslint.config.mjs`.

## Git rollback checkpoints
Work is committed in small steps for easy rollback.
- Show checkpoints:
```bash
git log --oneline -n 10
```
- Roll back safely:
```bash
git checkout <commit>
```
- Return to branch:
```bash
git checkout main
```
