# secret-set

MVP for SpinBerry built on Nuxt. Backend API is exposed via `/api/v1/*` with pluggable persistence:
- `memory` (default for fast local/e2e)
- `prisma` (Postgres)

## Local (without Docker)
```bash
bun install
bun run dev
```

Admin UI entrypoint: `http://localhost:3000/admin`

Temporary admin credentials bootstrap (form auth):
- Username: `admin`
- Password: `admin`
- API endpoints: `POST /api/v1/auth/admin/login`, `POST /api/v1/auth/admin/register`
- ⚠️ Temporary-only: credentials flow currently keeps registered passwords in process memory and must be replaced with hashed persistent storage before production use.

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

## AB platform integration
- Flags endpoint: `GET /api/v1/ab/flags?keys=flag_a,flag_b`
- Relay endpoint: `POST /api/ab/<service>/<method>` (alias `POST /api/v1/ab/<service>/<method>`).
- Env:
  - `AB_PLATFORM_ENABLED=true|false`
  - `AB_PLATFORM_BASE_URL=http://localhost:8080`
  - `AB_REGISTER_ON_STARTUP=true|false`
- Seed real platform dictionaries manually:
  - `AB_PLATFORM_BASE_URL=http://localhost:8080 bun run ab:seed`
- Default roadmap flags in mock fallback:
  - `group_draw_underfill_action=extend`
  - `spin_cta_variant=default`
  - `spin_animation_variant=default`
  - `promo_badge_variant=default`
  - `show_price_breakdown=true`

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
  - `ANTI_FRAUD_MAX_SPINS_PER_MINUTE=30`
  - `ANTI_FRAUD_NEW_ACCOUNT_COOLDOWN_MINUTES=10`
  - `ANTI_FRAUD_MAX_DEVICES_PER_DAY=5`
  - `ANTI_FRAUD_ALLOWED_COUNTRIES=RU`
  - `ANTI_FRAUD_MANUAL_REVIEW_RISK_SCORE=60`
  - `ANTI_FRAUD_REJECT_RISK_SCORE=80`
  - `ANTI_FRAUD_AUTO_BLOCK_RISK_SCORE=90`
- Admin anti-fraud endpoints:
  - `GET /api/v1/admin/users`
  - `POST /api/v1/admin/users/:id/block`
  - `GET /api/v1/admin/anti-fraud/signals`

## Observability
- Structured JSON logs are enabled for all requests (with `x-request-id`, method, route, userId when available).
- Request id middleware accepts incoming `X-Request-Id` or generates one automatically.
- Health and metrics endpoints:
  - `GET /api/health` — readiness (DB + Redis check)
  - `GET /api/health/live` — liveness
  - `GET /api/metrics` — Prometheus format (`spins_total`, `topups_total`, `errors_total`, `response_time`)
- Error tracking:
  - set `SENTRY_DSN` to enable Sentry for frontend and backend
  - frontend global error boundary is implemented via Nuxt plugin + `app/error.vue`
- Redis-backed infra:
  - `REDIS_URL=redis://localhost:6379`
  - `GLOBAL_RATE_LIMIT_PER_MINUTE=100` (per IP)
  - `MUTATION_RATE_LIMIT_PER_MINUTE=20` (per user)
  - Redis powers anti-fraud gift RL, catalog/session cache, and BullMQ queues

## File storage (local + S3)
- Upload endpoint (seller/admin): `POST /api/v1/files/upload`
- Body: `multipart/form-data` with `file` (`image/*`, max `5MB`), response includes original URL + `thumb`/`medium` variants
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

## Docker Compose (app + postgres + redis)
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

## CI/CD and deploy baseline
- CI pipeline (`.github/workflows/ci.yml`) runs:
  - `bun run lint`
  - `bunx nuxi typecheck`
  - `bun run test:unit` (Vitest, `tests/unit/*`)
  - Playwright E2E with docker-compose app stack and artifact upload
- Staging + preview deploy (`.github/workflows/deploy-staging.yml`):
  - Auto deploy on `main` and preview deploys for PR namespaces
  - Image build/push to GHCR + `kubectl apply` manifests
- Production deploy (`.github/workflows/deploy-production.yml`):
  - Manual dispatch with image tag
  - Rolling update + backup cronjob apply

## Infra manifests
K8s base manifests are in `infra/k8s/base/`:
- `deployment.yaml` (rolling update + DB migration initContainer)
- `admin-deployment.yaml` (dedicated admin pod/deployment)
- `service.yaml`, `admin-service.yaml`, `ingress.yaml` (TLS + cache headers + admin routing)
- `configmap.yaml`, `secret.example.yaml`
- `hpa.yaml`
- `backup-cronjob.yaml`
