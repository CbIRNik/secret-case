# Implementation Plan v1 (current repo)

## 0. Current state
- Repo сейчас single-app Nuxt scaffold.
- Сервер и core присутствуют минимально.

## 1. Restructure to monorepo (incremental)
1. Создать структуру:
   - `apps/web` (Nuxt)
   - `apps/api` (Elysia + Better Auth + Prisma)
   - `packages/config` (shared runtime/env parsing)
2. Перенести текущий Nuxt код в `apps/web` без изменения поведения.
3. Подключить workspace scripts в root `package.json`.

## 2. Backend bootstrap (`apps/api`)
1. Инициализировать Elysia app + `/api/v1` prefix.
2. Подключить Better Auth OAuth providers.
3. Подключить Prisma client.
4. Подключить Redis (cache/queue/rate-limit).
5. Подключить cron plugin для group draw finalize checks.

## 3. Data layer
1. Добавить `prisma/schema.prisma` (из текущего драфта).
2. Сгенерировать и применить первую миграцию.
3. Добавить seed:
   - роли
   - AB defaults
   - AppConfig defaults
4. Реализовать repositories/services для:
   - wallet
   - spins
   - products
   - gift/promo
   - group draws

## 4. Wallet and payment mock
1. Реализовать ledger logic (`WalletEntry`).
2. Реализовать hold/release/commit flow.
3. Реализовать topup mock provider + idempotency.
4. Добавить конфиг лимитов topup (`enabled/min/max`).

## 5. Catalog
1. Ввести provider interface:
   - `WbCatalogProvider`
   - `LocalCatalogProvider`
2. Сделать переключение провайдера конфигом.
3. Для local каталога реализовать seller CRUD + moderation block/unblock.
4. Подключить S3 upload service + optional thumbnail pipeline feature flag.

## 6. Spins
1. `POST /spins/quote`.
2. `POST /spins` транзакционно + idempotency.
3. Детальные conflict-codes (`409`) и UX-ready payload.
4. История спинов с пагинацией.

## 7. Gift/promo
1. Создание gift code эмитентом.
2. Redeem flow.
3. Promo validation and application.

## 8. Group draw
1. CRUD group draws (admin).
2. Join flow.
3. Cron finalize flow:
   - if participants >= min -> close
   - if underfill -> action by AB flag (`extend/cancel`)

## 9. AB adapter
1. Добавить `AbGateway` интерфейс.
2. Реализовать `MockAbGateway` (default flags only).
3. Внедрить `getAssignments` в backend endpoint `/ab/flags`.
4. Подключить получение флагов на фронт и использование в UI decisions.

## 10. Frontend integration (`apps/web`)
1. Подключить Eden client.
2. Pinia stores:
   - auth/session
   - wallet
   - spin composer
   - spin history
   - ab flags
3. Реализовать UI-экраны MVP:
   - login
   - catalog picker
   - spin composer + animation
   - result
   - wallet topup
   - history
4. UI на `shadcn-vue`; свои компоненты только при отсутствии эквивалента.

## 11. Reliability and guardrails
1. Добавить rate-limit middleware (mock anti-fraud hooks).
2. Добавить idempotency middleware for critical POST.
3. Добавить structured logging for spin flow.

## 12. Testing strategy (separate track)
1. Unit tests: pricing, probability, wallet hold flow.
2. Integration tests: `spins`, `topups`, `gift redeem`, conflicts.
3. E2E optional later.

## 13. Suggested milestone slicing
1. `M1`: auth + roles + wallet + topup mock.
2. `M2`: local catalog + seller CRUD + S3 upload.
3. `M3`: manual spin quote/commit/history.
4. `M4`: gift codes + promo.
5. `M5`: group draws + cron finalize + AB mock integration.
