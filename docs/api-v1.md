# API v1 (REST + Eden) Draft

Base path: `/api/v1`

## 1. Auth
Примечание: OAuth flow обслуживается Better Auth (Google/GitHub обязательны, Yandex/Telegram опционально).

- `GET /auth/providers`
- `GET /auth/session`
- `POST /auth/logout`

## 2. Profile and roles
- `GET /me`
  - returns: user profile, roles, wallet summary
- `GET /me/history/spins?cursor=&limit=`
  - returns: paginated detailed spin history

## 3. Wallet
- `GET /wallet`
  - returns: `balanceBerries`, `holdBerries`
- `GET /wallet/ledger?cursor=&limit=`
- `POST /wallet/topups`
  - headers: `Idempotency-Key`
  - body: `{ amountMoneyMinor, currency }`
  - returns: topup intent (mock provider)
- `POST /wallet/topups/:id/confirm`
  - headers: `Idempotency-Key`
  - returns: updated wallet balances
- `POST /payments/webhook`
  - provider callback endpoint (updates topup status and commits wallet on success)

## 4. Catalog
- `GET /catalog/products?source=&q=&sellerId=&cursor=&limit=`
- `GET /catalog/products/:id`
- `POST /seller/products`
  - roles: `SELLER|ADMIN`
- `PATCH /seller/products/:id`
  - roles: `SELLER|ADMIN`
  - behavior: может создавать `ProductChangeRequest` (delayed moderation path)
- `POST /catalog/change-requests`
  - roles: `SELLER|ADMIN`
  - body: `{ productId, title?, priceMinor? }`
  - creates pending `ProductChangeRequest`
- `POST /seller/products/:id/images`
  - upload -> S3
- `POST /seller/products/:id/block`
  - roles: `MODERATOR|ADMIN`
- `POST /seller/products/:id/unblock`
  - roles: `MODERATOR|ADMIN`
- `GET /catalog/moderation/change-requests`
  - roles: `MODERATOR|ADMIN`
  - returns pending queue with product diff (before/after)
- `POST /catalog/moderation/change-requests/:id/approve`
  - roles: `MODERATOR|ADMIN`
  - applies patch to `Product` and increments `version`
- `POST /catalog/moderation/change-requests/:id/reject`
  - roles: `MODERATOR|ADMIN`
  - body: `{ reason? }`
  - stores reject reason on request

## 5. Spin pricing and execution
- `POST /spins/quote`
  - body: `{ productIds: string[], excludedProductIds?: string[], promoCode?: string }`
  - returns:
    - effective item list
    - snapshots
    - `oddsN`
    - `avgPrice`
    - `commission`
    - `finalPriceBerries`
    - validation warnings/conflicts

- `POST /spins`
  - headers: `Idempotency-Key`
  - body: `{ type: "MANUAL" | "GIFT", productIds?, excludedProductIds?, giftCode?, promoCode? }`
  - transaction:
    - validate items
    - place wallet hold
    - snapshot + price freeze
    - random winner (`1/N`)
    - commit + history
  - returns:
    - spin id
    - final price
    - winning item snapshot
    - animation payload seed (optional)

- `GET /spins/:id`
- `GET /spins/:id/items`

## 6. Promo and gift codes
- `POST /promo/validate`
- `POST /gifts/redeem`
  - headers: `Idempotency-Key`
  - body: `{ code }`
- `POST /issuer/gifts`
  - roles: `SELLER|ADMIN`
  - body: emission params
- `GET /issuer/gifts?cursor=&limit=`

## 7. Group draw
- `POST /group-draws`
  - roles: `ADMIN`
- `GET /group-draws`
- `GET /group-draws/:id`
- `PATCH /group-draws/:id`
  - roles: `ADMIN`
- `POST /group-draws/:id/entries`
  - headers: `Idempotency-Key`
- `POST /group-draws/:id/finalize`
  - roles: `ADMIN` (также используется scheduler)

## 8. Notifications
- `GET /notifications?unreadOnly=&limit=`
  - roles: `BUYER|SELLER|MODERATOR|ADMIN`
  - returns: `{ items, unreadCount }`
- `POST /notifications/:id/read`
  - roles: `BUYER|SELLER|MODERATOR|ADMIN`
  - marks notification as read (`readAt`)
- channels:
  - `in-app` (persisted in `Notification`)
  - `email` (adapter stub)
  - `telegram` (uses `NotificationTelegramChat`)

## 9. AB flags (mock adapter facade)
- `GET /ab/flags`
  - returns assignment/default flags for current user context

## 10. Errors and concurrency
Common status codes:
- `400` validation
- `401` unauthorized
- `403` forbidden
- `404` not found
- `409` deterministic conflict (item removed/price changed/etc.)
- `422` business rule violation

Conflict payload example:
```json
{
  "code": "PRODUCT_REMOVED",
  "message": "Product is no longer eligible for spin",
  "productId": "...",
  "action": "REBUILD_CASE"
}
```

## 11. Eden contract notes
- Endpoint schemas должны быть объявлены в Elysia route definitions.
- Eden client используется в Nuxt для строгой типизации запросов/ответов.
- DTO можно держать рядом с backend-контрактами, отдельный shared package не обязателен на старте.
