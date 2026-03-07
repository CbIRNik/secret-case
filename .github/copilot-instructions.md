# Copilot Instructions — SpinBerry (secret-set)

## Проект
SpinBerry — платформа кейсов/спинов. Стек: Nuxt 4 + Elysia (Bun) + Prisma 7 + Better Auth + Eden.

## AB-тестирование
Проект интегрируется с внешней AB-платформой (`~/projects/ab-test-platform`).

- Полная документация интеграции: `docs/ab-platform.md`
- MCP-сервер `ab-platform-filesystem` подключён в `.vscode/mcp.json` — можно читать файлы платформы напрямую
- Reference SDK: `~/projects/ab-test-platform/usage-example/core/` (ABPlatformApi, ABTestService)
- Текущий mock-адаптер: `server/lib/ab/`

При работе с AB-флагами, экспериментами или трекингом событий — сверяйся с `docs/ab-platform.md` и при необходимости читай исходники платформы через MCP.

## Ключевые соглашения
- API версионируется под `/api/v1`
- Prisma 7 с `@prisma/adapter-pg` (не стандартный `new PrismaClient()`)
- Docker: `DATABASE_URL_DOCKER` для контейнеров (postgres:5432)
- FSD-подход в UI: features → widgets → pages
- shadcn-vue для UI-компонентов
