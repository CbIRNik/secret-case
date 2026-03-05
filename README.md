# secret-set

MVP for SpinBerry built on Nuxt. Current backend is exposed via `/api/v1/*` with a pluggable persistence layer:
- `memory` (default, used by e2e)
- `prisma` (scaffolded, switchable via env)

## Quick start
```bash
bun install
bun run dev
```

## E2E
```bash
bun run test:e2e:install
bun run test:e2e
```

## Persistence driver
Default is in-memory:
```env
MVP_PERSISTENCE_DRIVER=memory
```

To run with Prisma + Postgres:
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
```
4. Start app in prisma mode:
```bash
bun run dev:prisma
```

## Git rollback checkpoints
Work is committed in small steps for easy rollback.
- Show recent checkpoints:
```bash
git log --oneline -n 10
```
- Roll back to a checkpoint safely:
```bash
git checkout <commit>
```
- Return to current branch:
```bash
git checkout main
```
