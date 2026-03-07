# SpinBerry — Production Roadmap

> Дата: 7 марта 2026
> Статус: MVP ~85% реализован. Этот документ описывает план перехода к production-ready состоянию.

## Текущее состояние

### Реализовано (MVP)

| Область | Статус | Детали |
|---------|--------|--------|
| **Auth** | ✅ | Better Auth + Google/GitHub OAuth, mock-провайдер для тестов, cookie sessions |
| **RBAC** | ✅ | 4 роли (BUYER/SELLER/MODERATOR/ADMIN), middleware-гарды, multi-role |
| **Wallet** | ✅ | Ledger (CREDIT/DEBIT/HOLD/RELEASE/REFUND), hold с expiry, mock topup, стартовый бонус |
| **Spin** | ✅ | Quote → Execute (транзакционно), conflict detection (5 кодов), idempotency, `1/N` вероятность |
| **Catalog** | ✅ | CRUD (seller+admin), block/unblock (moderator), version tracking, in-memory + Prisma |
| **Discounts** | ✅ | Promo-коды (PERCENT/FIXED), Gift-коды с redemption tracking |
| **AB** | ✅ mock | Mock-адаптер с дефолтами, endpoint `/api/v1/ab/flags`, frontend hydration |
| **Anti-fraud** | ✅ mock | Rate-limiting (in-memory), amount caps, mock override |
| **Persistence** | ✅ | Двойной driver: memory (dev) + Prisma/PostgreSQL (prod) |
| **Tests** | ✅ | 11 E2E файлов (Playwright): smoke, spin flow, RBAC, conflicts, moderation, history |
| **Docker** | ✅ | docker-compose: PostgreSQL 16 + app service, healthchecks, auto-migrate+seed |

### Не реализовано / частично

| Область | Статус |
|---------|--------|
| Group Draws | ⚠️ Схема есть, endpoints/UI нет |
| Real AB Platform | ❌ Только mock |
| Production платежи | ❌ Mock topup |
| Redis | ❌ Всё in-memory |
| WB API | ❌ Только local catalog |
| S3 / файлы | ❌ Config есть, endpoints нет |
| Production антифрод | ❌ Только mock |
| Logging / мониторинг | ❌ |
| Notifications | ❌ |
| Admin-панель | ❌ |
| CI/CD | ❌ |
| Security hardening | ❌ |
| ProductChangeRequest workflow | ❌ Схема есть |
| Yandex/Telegram OAuth | ❌ |

---

## Параллельные треки (Feature Streams)

Каждый трек полностью независим и может выполняться параллельно.

---

### ТРЕК A: Group Draws — полный цикл

**Зависимости:** нет (Prisma-схема `GroupDraw`, `GroupDrawItem`, `GroupDrawEntry` готова)

| # | Задача | Детали |
|---|--------|--------|
| A1 | **CRUD endpoints** | `POST /api/v1/group-draws` (создание), `GET /api/v1/group-draws` (список), `GET /api/v1/group-draws/:id` (детали), `PATCH /api/v1/group-draws/:id` (обновление). Валидация: minParticipants, scheduledAt, items[], статусы OPEN/CLOSED/CANCELED/EXTENDED |
| A2 | **Endpoint присоединения** | `POST /api/v1/group-draws/:id/entries` — участник регистрируется. Проверка: draw OPEN, != max participants, user не дублируется. Hold ягодок при вступлении |
| A3 | **Finalization logic** | Бизнес-логика завершения: если participants >= minParticipants → CLOSED + розыгрыш для каждого. Если < min → читать AB-флаг `group_draw_underfill_action`. `extend` → новый scheduledAt + статус EXTENDED, `cancel` → CANCELED + возврат holds |
| A4 | **Cron/scheduled job** | Nuxt server plugin с `setInterval` (или BullMQ на Redis из трека E). По расписанию проверяет draws где `scheduledAt <= now && status IN (OPEN, EXTENDED)` → finalization |
| A5 | **Frontend: страница Group Draws** | `app/pages/group-draws/index.vue` (список), `app/pages/group-draws/[id].vue` (детали + присоединение). Stores: `useGroupDrawStore`. Widgets + features по FSD |
| A6 | **E2E тесты** | Создание draw, вступление участников, финализация, underfill-сценарий (extend/cancel) |

---

### ТРЕК B: Интеграция реальной AB-платформы

**Зависимости:** нет (AB-платформа работает отдельно, mock-адаптер уже есть)
**Справка:** `docs/ab-platform.md`, MCP-сервер `ab-platform-filesystem` в `.vscode/mcp.json`

| # | Задача | Детали |
|---|--------|--------|
| B1 | **Backend relay** | `server/api/ab/[...path].ts` — прокси к AB-платформе (по аналогии с `usage-example/server/api/ab/[...path].ts`). Env: `AB_PLATFORM_BASE_URL`, `AB_PLATFORM_ENABLED` |
| B2 | **SDK: ABPlatformApi + ABTestService** | Перенести из `usage-example/core/api/index.ts` и `core/services/ABTestService/` в `core/` secret-set. Адаптировать под Nuxt-плагин (`$core.abTestService`) |
| B3 | **Новый AbFlagsAdapter** | `server/lib/ab/platform-adapter.ts` — реализация `AbFlagsAdapter` через `ABPlatformApi.decide()`. Кеширование assignment'ов на уровне запроса. Fallback на mock при `AB_PLATFORM_ENABLED=false` или ошибке сети |
| B4 | **Event tracking** | Добавить `trackEvent()` в серверные хендлеры: `spin_completed`, `wallet_topup`, `gift_redeemed`, `promo_applied`, `group_draw_joined`. Передавать `assignment_token` из decision |
| B5 | **Регистрация EventTypes и Metrics** | Seed-скрипт или startup-хук: зарегистрировать event types и metric definitions в AB-платформе |
| B6 | **Обновить AB-флаги** | Добавить все флаги из ТЗ: `group_draw_underfill_action`, `spin_cta_variant`, `spin_animation_variant`, `promo_badge_variant`, `show_price_breakdown`. Обновить mock-defaults + зарегистрировать в платформе |
| B7 | **E2E тесты** | Тест с mock AB → тест с real AB (через dev-инстанс). Проверить fallback при недоступности |

---

### ТРЕК C: Production платежи + кошелёк

**Зависимости:** нет (mock topup уже работает)

| # | Задача | Детали |
|---|--------|--------|
| C1 | **Абстракция PaymentProvider** | `server/lib/payments/contract.ts` — интерфейс: `createPayment(amount, currency, metadata)`, `confirmPayment(paymentId)`, `getPaymentStatus(paymentId)`, `handleWebhook(event)` |
| C2 | **Mock provider** | `server/lib/payments/mock-provider.ts` — текущая логика topup-confirm, для тестов и dev |
| C3 | **YooKassa / Stripe provider** | `server/lib/payments/yookassa-provider.ts` (или Stripe). Создание платежа, подтверждение, обработка webhook'а. Env: `PAYMENT_PROVIDER`, `YOOKASSA_SHOP_ID`, `YOOKASSA_SECRET` |
| C4 | **Webhook endpoint** | `server/api/v1/payments/webhook.post.ts` — обработка callback'ов от провайдера. Верификация подписи. Обновление topup статуса → wallet credit |
| C5 | **Лимиты пополнений** | Реализовать `topupLimitsEnabled`, `topupMinMoneyMinor`, `topupMaxMoneyMinor` из nuxt.config. Per-user лимиты (дневной/месячный) через таблицу или Redis |
| C6 | **Frontend: платёжная форма** | Обновить `mockTopup()` в `useSessionStore` на реальный платёжный flow (redirect на провайдера или iframe). Показ статуса платежа |
| C7 | **Reconciliation** | Cron-джоб: найти "зависшие" topups (created > 30 min) → EXPIRED. Ledger-запись reversal |
| C8 | **E2E тесты** | Mock-провайдер: create → confirm. Webhook обработка. Лимиты |

---

### ТРЕК D: Wildberries API + каталог

**Зависимости:** нет (local catalog работает standalone)

| # | Задача | Детали |
|---|--------|--------|
| D1 | **WB API клиент** | `server/lib/wb/client.ts` — обёртка над WB Content API. Поиск товаров, получение карточки, цены, наличие. Rate-limiting запросов |
| D2 | **WB → Product маппинг** | `server/lib/wb/mapper.ts` — конвертация WB карточки в `CatalogProduct`. Маппинг: title, price, images, category |
| D3 | **Каталог-провайдер** | `server/lib/catalog/contract.ts` — `CatalogProvider` интерфейс. Реализации: `LocalCatalogProvider` (текущий m1-catalog), `WBCatalogProvider`. Dispatcher по `ProductSource` |
| D4 | **Sync-worker** | Периодическая синхронизация цен и наличия WB-товаров. Обновление `priceMinor`, `status` при изменениях. Таблица `ProductSyncLog` для аудита |
| D5 | **Endpoint поиска WB** | `GET /api/v1/catalog/wb/search?q=...` — поиск по WB API для sellers (добавление WB-товара в каталог) |
| D6 | **Frontend: WB товары** | В seller-каталоге: кнопка "Добавить с WB" → модал поиска → preview → добавить. Source-бейдж (WB/LOCAL) |
| D7 | **E2E тесты** | Mock WB API responses, sync-сценарии |

---

### ТРЕК E: Redis + инфраструктура

**Зависимости:** нет (всё работает in-memory, Redis добавляется параллельно)

| # | Задача | Детали |
|---|--------|--------|
| E1 | **Redis в docker-compose** | Добавить Redis-сервис в `docker-compose.yml`. Env: `REDIS_URL` |
| E2 | **Redis клиент** | `server/lib/redis.ts` — singleton ioredis/unstorage. Lazy-init с reconnect |
| E3 | **Rate-limiting на Redis** | Заменить in-memory rate-limiter в `anti-fraud.ts` на Redis (sliding window). Работает в multi-instance |
| E4 | **Кеширование** | Session cache (Redis), catalog cache (TTL 60s), AB assignments cache (TTL на request). `server/lib/cache.ts` |
| E5 | **Очереди (BullMQ)** | `server/lib/queue.ts` — queue для: group-draw finalization, WB sync, payment reconciliation, event tracking batch. Workers в Nuxt server plugin |
| E6 | **Rate-limit middleware** | `server/middleware/rate-limit.ts` — глобальный rate-limit per IP (100 req/min). Per-user rate-limit для мутаций (20 req/min) |

---

### ТРЕК F: Файлы + S3

**Зависимости:** нет (config `storageProvider: 'local' | 's3'` уже есть в nuxt.config)

| # | Задача | Детали |
|---|--------|--------|
| F1 | **Storage абстракция** | `server/lib/storage/contract.ts` — `StorageProvider`: `upload(file, path)`, `getUrl(path)`, `delete(path)` |
| F2 | **Local provider** | `server/lib/storage/local-provider.ts` — сохранение в `storageLocalDir`, отдача через static-сервер |
| F3 | **S3 provider** | `server/lib/storage/s3-provider.ts` — AWS SDK v3 (S3Client). Upload, signed URLs, delete. Конфиг из nuxt.config |
| F4 | **Upload endpoint** | `POST /api/v1/files/upload` — multipart/form-data. Валидация: тип (image/*), размер (≤5MB), seller/admin only. Возвращает URL |
| F5 | **Thumbnail/resize** | `server/lib/storage/image-processor.ts` — sharp для ресайза. Генерация thumb (200x200), medium (600x600). Upload обоих |
| F6 | **Связь с Product** | `PATCH /api/v1/catalog/products/:id` — принимает `imageUrls[]`. Запись в `ProductImage` таблицу |
| F7 | **Frontend: загрузка изображений** | Drag-n-drop зона в форме создания/редактирования товара. Preview. Порядок images (drag-sort) |

---

### ТРЕК G: Production антифрод

**Зависимости:** нет (mock антифрод уже работает)

| # | Задача | Детали |
|---|--------|--------|
| G1 | **Антифрод контракт** | `server/lib/anti-fraud/contract.ts` — `AntiFraudEngine`: `evaluate(action, context) → { allowed, reason, riskScore }` |
| G2 | **Правила** | Velocity checks (N спинов/мин), аномалии суммы, IP-based geo check, device fingerprint, новый аккаунт cooldown |
| G3 | **Хранилище сигналов** | Redis sorted sets для velocity. Таблица `AntiFraudEvent` для логирования решений |
| G4 | **Блокировка аккаунта** | `POST /api/v1/admin/users/:id/block` — блокировка при срабатывании. Поле `blockedAt` в User. Проверка в `requireUser()` |
| G5 | **Dashboard (admin)** | Отображение riskScore, последних сигналов, manual review queue |

---

### ТРЕК H: Дополнительные OAuth-провайдеры

**Зависимости:** нет (Better Auth уже настроен)

| # | Задача | Детали |
|---|--------|--------|
| H1 | **Yandex OAuth** | Добавить Yandex provider в Better Auth. Env: `OAUTH_YANDEX_CLIENT_ID`, `OAUTH_YANDEX_CLIENT_SECRET` |
| H2 | **Telegram OAuth** | Telegram Login Widget + Better Auth custom provider. Bot token для верификации |
| H3 | **Frontend: кнопки авторизации** | Обновить `AuthButtons.vue` — условное отображение провайдеров по env-флагам |
| H4 | **E2E тесты** | Mock для каждого провайдера |

---

### ТРЕК I: ProductChangeRequest (модерация seller-правок)

**Зависимости:** нет (Prisma-схема `ProductChangeRequest` готова)

| # | Задача | Детали |
|---|--------|--------|
| I1 | **Workflow endpoints** | `POST /api/v1/catalog/change-requests` (seller подаёт запрос на правку), `GET /api/v1/catalog/moderation/change-requests` (модератор видит очередь), `POST .../approve`, `POST .../reject` |
| I2 | **Apply logic** | При approve: применить diff к Product, инкрементировать `version`. При reject: сохранить причину |
| I3 | **Frontend: очередь модерации** | Новый таб на странице модератора: список change-requests, diff-view (было/стало), кнопки approve/reject |
| I4 | **Notifications** | Уведомление seller'у о решении (email/in-app, трек K) |

---

### ТРЕК J: Logging, мониторинг, observability

**Зависимости:** нет

| # | Задача | Детали |
|---|--------|--------|
| J1 | **Structured logging** | `server/lib/logger.ts` — pino/winston. JSON-формат. Context: requestId, userId, action. Все endpoints логируют вход/выход/ошибки |
| J2 | **Request ID middleware** | `server/middleware/request-id.ts` — генерация `X-Request-Id`, передача в контекст |
| J3 | **Audit log** | Таблица `AuditLog` (userId, action, entityType, entityId, diff, ip, timestamp). Запись для: block/unblock, role change, config change, spin execute |
| J4 | **Health endpoints** | `GET /api/health` (readiness: DB + Redis ping), `GET /api/health/live` (liveness) |
| J5 | **Metrics endpoint** | `GET /api/metrics` — Prometheus-формат. Counters: spins_total, topups_total, errors_total. Histograms: response_time |
| J6 | **Error tracking** | Sentry SDK (или аналог). Nuxt plugin для frontend + server middleware. Env: `SENTRY_DSN` |
| J7 | **Frontend error boundary** | Global error handler в Nuxt, отправка в Sentry |

---

### ТРЕК K: Уведомления

**Зависимости:** нет

| # | Задача | Детали |
|---|--------|--------|
| K1 | **Notification контракт** | `server/lib/notifications/contract.ts` — `NotificationChannel`: `send(userId, template, data)`. Каналы: email, in-app, telegram |
| K2 | **Email канал** | `server/lib/notifications/email.ts` — Resend/Nodemailer. Шаблоны: welcome, spin_result, gift_received, moderation_decision |
| K3 | **In-app канал** | Таблица `Notification` (userId, type, title, body, read, createdAt). Endpoints: `GET /api/v1/notifications`, `POST /api/v1/notifications/:id/read` |
| K4 | **Telegram канал** | Telegram Bot API для отправки уведомлений. Привязка chat_id к userId |
| K5 | **Frontend: колокольчик** | Компонент уведомлений в header. Badge с unread-count. Dropdown-список. Mark as read |
| K6 | **Triggers** | Отправлять при: spin result, gift redeem, moderation decision, group draw finalization, wallet topup confirmed |

---

### ТРЕК L: Admin-панель

**Зависимости:** нет (RBAC middleware для ADMIN уже есть)

| # | Задача | Детали |
|---|--------|--------|
| L1 | **Admin layout** | `app/layouts/Admin.vue` + middleware. Sidebar с навигацией |
| L2 | **Пользователи** | `app/pages/admin/users.vue` — список, поиск, роли, block/unblock. `GET/PATCH /api/v1/admin/users` |
| L3 | **Конфигурация** | `app/pages/admin/config.vue` — CRUD для AppConfig. Изменение runtime-параметров без редеплоя (комиссия, бонус, лимиты) |
| L4 | **Статистика** | `app/pages/admin/dashboard.vue` — KPI: спинов/день, выручка, active users, wallet balances. Графики |
| L5 | **Audit log viewer** | `app/pages/admin/audit.vue` — фильтруемый лог действий |
| L6 | **AB experiments** | `app/pages/admin/experiments.vue` — управление экспериментами через AB-платформу SDK (create/start/pause/close, reports) |

---

### ТРЕК M: CI/CD + DevOps

**Зависимости:** нет

| # | Задача | Детали |
|---|--------|--------|
| M1 | **GitHub Actions: lint + typecheck** | `.github/workflows/ci.yml` — `bun run lint`, `bunx nuxi typecheck` на push/PR |
| M2 | **GitHub Actions: unit tests** | Vitest для server/lib/ (spin logic, discount eval, anti-fraud). `bun run test:unit` |
| M3 | **GitHub Actions: E2E tests** | Playwright в CI. Docker-compose up → tests → down. Артефакты (screenshots, traces) |
| M4 | **Docker multi-stage** | Оптимизация Dockerfile: builder → runtime. .dockerignore. Layer caching |
| M5 | **Helm chart / K8s manifests** | `infra/k8s/` — Deployment, Service, Ingress, ConfigMap, Secrets. HPA для autoscaling |
| M6 | **Staging environment** | Автодеплой на staging по merge в main. Preview deployments для PR |
| M7 | **Production deploy** | Blue-green или rolling update. DB migration как init-container. Backup strategy |
| M8 | **SSL + CDN** | Cloudflare/Nginx. HTTPS termination. Static assets caching |

---

### ТРЕК N: Security hardening

**Зависимости:** нет

| # | Задача | Детали |
|---|--------|--------|
| N1 | **CSRF protection** | Double-submit cookie или synchronizer token для мутаций |
| N2 | **Content Security Policy** | Nuxt `security` модуль. CSP headers, HSTS, X-Frame-Options |
| N3 | **Input validation** | Zod/Valibot schemas на всех POST/PATCH endpoints. Sanitize HTML/XSS |
| N4 | **SQL injection audit** | Ревью всех Prisma queries. Parameterized queries only |
| N5 | **Secrets management** | Все секреты через env. Никаких hardcoded tokens. `.env.example` с описаниями |
| N6 | **Dependency audit** | `bun audit` в CI. Dependabot/Renovate для обновлений |
| N7 | **Rate limiting (API-level)** | Per-IP и per-user. Защита от DDoS (трек E6) + WAF на уровне CDN |
| N8 | **Wallet overflow protection** | BigInt для сумм. Проверка на отрицательные балансы. Double-spend prevention через SELECT FOR UPDATE |

---

### ТРЕК O: Качество фронтенда + UX

**Зависимости:** нет

| # | Задача | Детали |
|---|--------|--------|
| O1 | **Анимация спина** | Canvas/CSS анимация рулетки. AB-варианты (`spin_animation_variant`). Плавный результат |
| O2 | **Responsive design** | Mobile-first. Адаптивная навигация (sidebar → bottom nav). SSR-width plugin уже есть |
| O3 | **Loading states** | Skeleton-компоненты (shadcn-vue Skeleton уже подключён) на всех данных. Optimistic updates |
| O4 | **Error handling UX** | Toast-уведомления при ошибках. Retry-кнопки. Offline state |
| O5 | **i18n** | `@nuxtjs/i18n` — минимум ru + en. Вынести все строки в locale-файлы |
| O6 | **SEO + meta** | `useHead()` на всех страницах. OG-теги. Structured data |
| O7 | **Accessibility** | ARIA-атрибуты. Keyboard navigation. Contrast compliance (WCAG 2.1 AA) |
| O8 | **PWA** | Service worker для offline. App manifest. Push notifications (связать с треком K) |

---

## Матрица зависимостей

```
A (Group Draws)           — независим, можно A4 связать с E5 (BullMQ) позже
B (AB Platform)           — независим
C (Production Payments)   — независим
D (WB API)                — независим
E (Redis)                 — независим, улучшает A4, C7, G3, F5
F (Files + S3)            — независим
G (Anti-fraud)            — выигрывает от E (Redis), но может начать in-memory
H (OAuth providers)       — независим
I (Change Requests)       — независим, связан с K (notifications) опционально
J (Logging/Monitoring)    — независим
K (Notifications)         — независим
L (Admin panel)           — независим, может использовать B6 (AB SDK) и J (audit)
M (CI/CD)                 — независим, запускается первым
N (Security)              — независим
O (Frontend UX)           — независим
```

## Рекомендуемый порядок старта

| Приоритет | Треки | Обоснование |
|-----------|-------|-------------|
| **P0 — сразу** | **M** (CI/CD), **E** (Redis), **N** (Security) | Инфраструктурный фундамент, без которого production невозможен |
| **P1 — высокий** | **A** (Group Draws), **B** (AB Platform), **C** (Payments), **J** (Logging) | Core бизнес-фичи и observability |
| **P2 — средний** | **F** (Files/S3), **D** (WB API), **G** (Anti-fraud), **I** (Change Requests) | Расширение функциональности |
| **P3 — дополнения** | **H** (OAuth), **K** (Notifications), **L** (Admin), **O** (Frontend UX) | UX и convenience |

## Технические ссылки

| Документ | Описание |
|----------|----------|
| `docs/idea.md` | ТЗ MVP (требования, сценарии, формулы) |
| `docs/ab-platform.md` | Интеграция с AB-платформой (API, SDK, план перехода) |
| `docs/api-v1.md` | REST API спецификация (endpoints, payloads, ошибки) |
| `docs/erd-prisma-v1.md` | Модель данных (ERD, Prisma-схема, notable decisions) |
| `prisma/schema.prisma` | Актуальная Prisma-схема (20+ моделей) |
