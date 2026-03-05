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
