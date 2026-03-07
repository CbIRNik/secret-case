# AB Test Platform — Справка для интеграции

> Исходный код платформы: `~/projects/ab-test-platform`
> MCP-сервер `ab-platform-filesystem` подключён в `.vscode/mcp.json` — агенты могут читать файлы платформы напрямую.

## 1. Архитектура платформы

Монорепозиторий на Rust. Микросервисы общаются по gRPC (tonic + protobuf).

### Микросервисы

| Сервис | Роль | Хранилище |
|---|---|---|
| **experiment-registry** | Центральный реестр флагов, экспериментов, конфликтных доменов | PostgreSQL, Redis |
| **decision** | Высокопроизводительный движок assignment'ов | Redis (кеш) |
| **events** | Приём и валидация пользовательских событий | PostgreSQL, ClickHouse, Redis |
| **metrics** | Расчёт метрик и построение отчётов | PostgreSQL |
| **auth-service** | Управление пользователями и JWT | PostgreSQL, Redis |
| **review** | Workflow утверждения экспериментов | PostgreSQL |
| **guardrails** | Автоматический мониторинг и circuit-breaker | PostgreSQL |
| **notifications** | Отправка алертов (Telegram, Discord, Email) | PostgreSQL |
| **autopilot** | Автоматизация | PostgreSQL |
| **library** | Общие утилиты | — |
| **logs** | Аудит и логирование | — |

### Инфраструктура

```bash
cd infra && make k8s-up   # запуск всех сервисов
cd infra && make k8s-down  # остановка
```

Требует k8s-secret `ab-platform-secrets` (JWT_SECRET, PG_DSN_*, и т.д.).

---

## 2. Ключевые gRPC API

### 2.1 Флаги (FlagsService)

```
ab.experiment_registry.v1.FlagsService/CreateFlag
ab.experiment_registry.v1.FlagsService/GetFlag
ab.experiment_registry.v1.FlagsService/ListFlags
ab.experiment_registry.v1.FlagsService/UpdateFlagDefault
```

**CreateFlagRequest:**
```typescript
{
  key: string;                    // "group_draw_underfill_action"
  value_type: "FLAG_VALUE_TYPE_BOOL" | "FLAG_VALUE_TYPE_NUMBER" | "FLAG_VALUE_TYPE_STRING";
  default_value: { b?: boolean; n?: number; s?: string };
  description?: string;
}
```

### 2.2 Эксперименты (ExperimentsService)

```
ab.experiment_registry.v1.ExperimentsService/CreateExperiment
ab.experiment_registry.v1.ExperimentsService/UpdateExperiment
ab.experiment_registry.v1.ExperimentsService/GetExperiment
ab.experiment_registry.v1.ExperimentsService/ListExperiments
ab.experiment_registry.v1.ExperimentsService/StartExperiment
ab.experiment_registry.v1.ExperimentsService/PauseExperiment
ab.experiment_registry.v1.ExperimentsService/ResumeExperiment
ab.experiment_registry.v1.ExperimentsService/CloseExperiment
ab.experiment_registry.v1.ExperimentsService/ArchiveExperiment
```

**CreateExperimentRequest:**
```typescript
{
  experiment_key: string;         // "spin_cta_test_v1"
  flag_key: string;               // ссылка на флаг
  name: string;
  description?: string;
  traffic_bp: number;             // basis points: 5000 = 50%
  salt: string;                   // для бакетирования
  targeting_rule?: Record<string, unknown>;  // JSON DSL
  conflict_domain_key?: string;
  priority?: number;
  variants: Array<{
    name: string;
    value: { b?: boolean; n?: number; s?: string };
    weight_bp: number;            // 5000 = 50% трафика
    is_control: boolean;
  }>;
}
```

### 2.3 Decision (DecisionAdminService)

```
ab.decision.v1.DecisionAdminService/Decide
ab.decision.v1.DecisionAdminService/GetCacheVersion
ab.decision.v1.DecisionAdminService/BumpCacheVersion
```

**DecisionRequest / DecisionResponse:**
```typescript
// Request
{ flag_key: string; user_id: string; dsl_params?: Record<string, unknown> }

// Response
{ token: string; value?: { b?: boolean; n?: number; s?: string } }
```

`token` — JWT, содержит `decision_id`, `experiment_key`, `variant_key`. Передаётся при трекинге событий.

### 2.4 События (EventsService)

```
events.v1.EventsService/UpsertEventType
events.v1.EventsService/IngestEvents
events.v1.EventsService/GetMetrics
```

**EventPayload:**
```typescript
{
  event_id: string;               // UUID (дедупликация)
  event_type_key: string;         // "spin_completed"
  decision_id: string;            // из DecisionResponse.token
  person_id: string;              // userId
  event_time: string;             // ISO 8601
  assignment_token: string;       // JWT из Decide
  props?: Record<string, unknown>;
}
```

### 2.5 Метрики (MetricsService)

```
metrics.v1.MetricsService/UpsertMetricDefinition
metrics.v1.MetricsService/UpsertExperimentMetricBinding
metrics.v1.MetricsService/RecomputeExperimentMetrics
metrics.v1.MetricsService/BuildExperimentReport
```

**Типы метрик:** COUNT, UNIQUE_USERS, RATE, AVG_PROP, P95_PROP
**Роли метрик:** PRIMARY, GUARDRAIL, SECONDARY

### 2.6 Auth (AuthService)

```
auth.AuthService/ValidateToken
auth.AuthService/CreateUser
auth.AuthService/GetUser
auth.AuthService/UpdateUser
auth.AuthService/UpdateUserRoles
auth.AuthService/DeleteUser
```

**Роли:** ADMIN, EXPERIMENTER, APPROVER, VIEWER

---

## 3. Клиентская интеграция (TypeScript SDK)

Референс: `~/projects/ab-test-platform/usage-example/core/`

### 3.1 Архитектура SDK

```
core/
  contract.ts       — ICoreRegistry интерфейс
  registry.ts       — createCoreRegistry() фабрика
  api/index.ts      — ABPlatformApi (HTTP-клиент к relay)
  services/
    ABTestService/  — бизнес-слой поверх API
  types/index.d.ts  — Nuxt augmentation ($core)
```

### 3.2 Backend Relay (прокси к gRPC)

Файл: `server/api/ab/[...path].ts`

```typescript
// Проксирует HTTP POST к gRPC JSON-RPC эндпоинтам платформы
// Путь: /api/ab/{service}/{method} → AB_PLATFORM_BASE_URL/{service}/{method}
// Передаёт заголовки: x-ab-actor-user-id, x-ab-actor-roles
```

### 3.3 Ключевые методы ABTestService

```typescript
interface IABTestService {
  // Контекст актора
  setActor(userId: string, roles: AuthRole[]): void;
  clearActor(): void;
  getActor(): ActorContext | null;

  // Управление пользователями
  registerUser(input): Promise<{ id: string }>;
  updateUserRoles(input): Promise<void>;
  getUser(userId: string): Promise<...>;

  // Флаги и эксперименты
  createFlag(input: CreateFlagRequest): Promise<void>;
  listFlags(): Promise<Array<{ id, key, value_type }>>;
  createExperiment(input: CreateExperimentRequest): Promise<void>;
  listExperiments(flagKey?: string): Promise<Array<...>>;
  startExperiment(id: string): Promise<void>;
  pauseExperiment(id: string): Promise<void>;
  resumeExperiment(id: string): Promise<void>;

  // Ядро: assignment
  decide(request: DecisionRequest): Promise<AssignmentContext>;
  //   AssignmentContext { token, value, decisionId, experimentKey, variantKey }

  // Трекинг событий
  trackEvent(input): Promise<IngestEventsResponse>;
  upsertEventType(input): Promise<void>;
  getEventsMetrics(input): Promise<EventsMetricsResponse>;

  // Метрики и отчёты
  upsertMetricDefinition(input): Promise<void>;
  bindMetricToExperiment(input): Promise<void>;
  recomputeMetrics(input): Promise<number>;
  buildReport(input): Promise<BuildExperimentReportResponse>;
}
```

---

## 4. Текущая интеграция в secret-set (MVP mock)

Сейчас в secret-set используется упрощённый мок-адаптер:

```
server/lib/ab/
  contract.ts      — AbFlagsAdapter { getFlags(userId, keys) }
  mock-adapter.ts  — возвращает захардкоженные дефолты
  index.ts         — getAbFlagsAdapter() → mockAbFlagsAdapter

server/api/v1/ab/
  flags.get.ts     — GET /api/v1/ab/flags?keys=a,b,c
```

### MVP AB-флаги (из idea.md)

| Флаг | Дефолт | Описание |
|---|---|---|
| `group_draw_underfill_action` | `"extend"` | Действие при недоборе участников |
| `spin_cta_variant` | `"default"` | Вариант CTA-кнопки |
| `spin_animation_variant` | `"default"` | Вариант анимации |
| `promo_badge_variant` | `"default"` | Вариант промо-бейджа |
| `show_price_breakdown` | `true` | Показывать разбивку цены |

---

## 5. План перехода: mock → production AB-платформа

### Шаг 1: Backend relay
Добавить `server/api/ab/[...path].ts` — прокси к платформе (по аналогии с usage-example).

### Шаг 2: SDK
Перенести `ABPlatformApi` и `ABTestService` из usage-example в `core/` secret-set (или подключить как пакет).

### Шаг 3: Адаптер
Заменить `AbFlagsAdapter` на обёртку над `ABTestService.decide()`:
- `getFlags()` → вызов `decide()` для каждого flag_key
- Кеширование результатов на время сессии/запроса

### Шаг 4: Трекинг
Добавить отправку событий (`trackEvent`) в ключевых сценариях:
- spin_completed
- gift_redeemed
- promo_applied
- wallet_topup

### Шаг 5: Конфигурация
```env
AB_PLATFORM_BASE_URL=http://localhost:8080   # dev/staging
AB_PLATFORM_ENABLED=true                      # feature toggle
```

При `AB_PLATFORM_ENABLED=false` — fallback на mock-adapter.

---

## 6. Полезные ссылки внутри ab-test-platform

| Что | Путь |
|---|---|
| Proto-файлы experiment-registry | `experiment-registry/proto/` |
| Proto-файлы events | `events/proto/` |
| Proto-файлы metrics | `metrics/proto/` |
| Proto-файлы decision | `decision/proto/` |
| Proto-файлы auth | `auth-service/proto/` |
| Usage-example (reference client) | `usage-example/` |
| SDK типы | `usage-example/core/api/index.ts` |
| SDK сервис | `usage-example/core/services/ABTestService/index.ts` |
| Backend relay | `usage-example/server/api/ab/[...path].ts` |
| Infra README | `infra/README.md` |
