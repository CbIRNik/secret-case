# ERD + Prisma Draft v1

## Scope
Документ фиксирует черновую модель данных для MVP SpinBerry на PostgreSQL + Prisma.

## Domain ERD (high level)
- `User` 1-1 `Wallet`
- `User` 1-N `Spin`
- `User` M-N `Role` через `UserRole`
- `User` 1-N `Product` (как seller)
- `Product` 1-N `ProductImage`
- `Product` 1-N `ProductChangeRequest`
- `Spin` 1-N `SpinItem`
- `Spin` 1-1 optional `WalletHold`
- `Spin` optional -> `PromoCode` / `GiftCode` / `GroupDraw`
- `GiftCode` 1-N `GiftCodeRedemption`
- `GroupDraw` 1-N `GroupDrawItem`
- `GroupDraw` 1-N `GroupDrawEntry`
- `Wallet` 1-N `WalletEntry`
- `User` 1-N `WalletTopup`
- `IdempotencyRequest` хранит ответ критичных операций

## Key entities
- Auth: `User`, `AuthAccount`, `AuthSession`, `UserRole`
- Wallet: `Wallet`, `WalletEntry`, `WalletHold`, `WalletTopup`
- Catalog: `Product`, `ProductImage`, `ProductChangeRequest`
- Spins: `Spin`, `SpinItem`
- Codes: `PromoCode`, `GiftCode`, `GiftCodeRedemption`
- Group: `GroupDraw`, `GroupDrawItem`, `GroupDrawEntry`
- Infra: `IdempotencyRequest`, `AppConfig`, `AbFlagDefault`

## Notable decisions
- Soft-delete предусмотрен для ключевых сущностей (`User`, `Product`, `PromoCode`, `GiftCode`, `GroupDraw`).
- Цена для расчета спина берется из snapshot в `SpinItem`.
- Выигрышный элемент фиксируется ссылкой `Spin.winningItemId`.
- Идемпотентность поддерживается таблицей `IdempotencyRequest` + уникальным ключом в `Spin`/`WalletTopup`.
- Конкурентные конфликты сериализуются через `Spin.conflictCode/conflictMessage`.

## Config keys (recommended)
- `wallet.start_bonus_berries`
- `wallet.topup_limits.enabled`
- `wallet.topup_limits.min_minor`
- `wallet.topup_limits.max_minor`
- `spin.case_commission_berries`
- `gift.defaults.max_uses`
- `gift.defaults.ttl_hours`
- `ab.group_draw_underfill_action`

## AB default flags (table `AbFlagDefault`)
- `group_draw_underfill_action = "extend"`
- `spin_cta_variant = "default"`
- `spin_animation_variant = "default"`
- `promo_badge_variant = "default"`
- `show_price_breakdown = true`

## Notes for implementation
- Модель auth может быть подправлена под точный adapter Better Auth.
- Для monetary значений используется minor units (`Int`) + `CurrencyCode`.
- Для топапов курс конвертации фиксируется в `WalletTopup.rate`.
