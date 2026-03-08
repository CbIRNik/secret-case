type ErrorRecord = Record<string, unknown>

export type SpinUserErrorKey =
  | "spin.errors.insufficientFunds"
  | "spin.errors.noSelectedItems"
  | "spin.errors.network"
  | "spin.errors.invalidQuote"
  | "spin.errors.invalidPromo"
  | "spin.errors.invalidGift"
  | "spin.errors.invalidCode"
  | "spin.errors.tooManyItems"
  | "spin.errors.rateLimited"
  | "spin.errors.unauthorized"
  | "spin.errors.generic"

export type TopupUserErrorKey =
  | "errors.network"
  | "errors.rateLimited"
  | "errors.unauthorized"
  | "profile.panel.topup.errors.invalidAmount"
  | "profile.panel.topup.errors.dailyLimit"
  | "profile.panel.topup.errors.monthlyLimit"
  | "profile.panel.topup.errors.generic"

export type NotificationUserErrorKey =
  | "errors.network"
  | "errors.rateLimited"
  | "errors.unauthorized"
  | "notifications.errors.notFound"
  | "notifications.errors.generic"

export type GiftUserErrorKey =
  | "errors.network"
  | "errors.rateLimited"
  | "errors.unauthorized"
  | "gifts.errors.invalidCode"
  | "gifts.errors.expiredCode"
  | "gifts.errors.alreadyUsed"
  | "gifts.errors.generic"

function isRecord(value: unknown): value is ErrorRecord {
  return typeof value === "object" && value !== null
}

function readStringField(record: ErrorRecord, key: string): string | null {
  const value = record[key]
  return typeof value === "string" ? value : null
}

function readErrorData(error: unknown): ErrorRecord | null {
  if (!isRecord(error)) {
    return null
  }

  if (isRecord(error.data)) {
    return error.data
  }

  const response = error.response
  if (isRecord(response) && isRecord(response._data)) {
    return response._data
  }

  return null
}

export function readErrorStatus(error: unknown): number | null {
  if (!isRecord(error)) {
    return null
  }

  const statusCode = error.statusCode
  if (typeof statusCode === "number") {
    return statusCode
  }

  const status = error.status
  if (typeof status === "number") {
    return status
  }

  const response = error.response
  if (isRecord(response) && typeof response.status === "number") {
    return response.status
  }

  return null
}

export function sanitizeTransportErrorMessage(message: string): string {
  return message
    .replace(/^Error:\s*\[[A-Z]+\]\s*"[^"]+":\s*/i, "")
    .replace(/^\[[A-Z]+\]\s*"[^"]+":\s*/i, "")
    .trim()
}

export function readErrorMessage(error: unknown): string {
  if (isRecord(error)) {
    const data = readErrorData(error)
    if (data) {
      const dataMessage
        = readStringField(data, "statusMessage")
          ?? readStringField(data, "message")
          ?? (isRecord(data.conflict) ? readStringField(data.conflict, "message") : null)

      if (dataMessage) {
        return sanitizeTransportErrorMessage(dataMessage)
      }
    }

    const directMessage = readStringField(error, "message")
    if (directMessage) {
      return sanitizeTransportErrorMessage(directMessage)
    }
  }

  return sanitizeTransportErrorMessage(error instanceof Error ? error.message : "")
}

function isNetworkError(message: string): boolean {
  return (
    message.includes("failed to fetch")
    || message.includes("networkerror")
    || message.includes("network request failed")
    || message.includes("load failed")
  )
}

function isRateLimitError(status: number | null, message: string): boolean {
  return status === 429 || message.includes("too many") || message.includes("rate limit")
}

function readSpinConflictCode(error: unknown): string | null {
  const data = readErrorData(error)
  if (!data || !isRecord(data.conflict)) {
    return null
  }
  return readStringField(data.conflict, "code")
}

export function mapSpinApiError(error: unknown): SpinUserErrorKey {
  const status = readErrorStatus(error)
  const message = readErrorMessage(error).toLowerCase()
  const conflictCode = readSpinConflictCode(error)

  if (isNetworkError(message)) {
    return "spin.errors.network"
  }

  if (isRateLimitError(status, message)) {
    return "spin.errors.rateLimited"
  }

  if (status === 401 || status === 403) {
    return "spin.errors.unauthorized"
  }

  if (
    status === 409
    || conflictCode === "PRICE_CHANGED"
    || conflictCode === "PRODUCT_REMOVED"
    || conflictCode === "PRODUCT_BLOCKED"
    || conflictCode === "STOCK_UNAVAILABLE"
    || conflictCode === "CONCURRENCY_CONFLICT"
  ) {
    return "spin.errors.invalidQuote"
  }

  if (message.includes("insufficient berries balance")) {
    return "spin.errors.insufficientFunds"
  }

  if (
    message.includes("no eligible products after filtering")
    || message.includes("at least 1")
    || message.includes("must contain at least")
  ) {
    return "spin.errors.noSelectedItems"
  }

  if (message.includes("promo code")) {
    return "spin.errors.invalidPromo"
  }

  if (message.includes("gift code")) {
    return "spin.errors.invalidGift"
  }

  if (
    message.includes("code not found")
    || message.includes("invalid code")
    || message.includes("невалид")
    || message.includes("невер")
  ) {
    return "spin.errors.invalidCode"
  }

  if (
    message.includes("at most")
    || message.includes("too big")
    || message.includes("must contain at most")
  ) {
    return "spin.errors.tooManyItems"
  }

  if (message.includes("quote is required")) {
    return "spin.errors.invalidQuote"
  }

  return "spin.errors.generic"
}

export function mapTopupApiError(error: unknown): TopupUserErrorKey {
  const status = readErrorStatus(error)
  const message = readErrorMessage(error).toLowerCase()

  if (isNetworkError(message)) {
    return "errors.network"
  }

  if (isRateLimitError(status, message)) {
    return "errors.rateLimited"
  }

  if (status === 401 || status === 403) {
    return "errors.unauthorized"
  }

  if (message.includes("daily topup limit exceeded")) {
    return "profile.panel.topup.errors.dailyLimit"
  }

  if (message.includes("monthly topup limit exceeded")) {
    return "profile.panel.topup.errors.monthlyLimit"
  }

  if (message.includes("topup amount must")) {
    return "profile.panel.topup.errors.invalidAmount"
  }

  return "profile.panel.topup.errors.generic"
}

export function mapNotificationApiError(error: unknown): NotificationUserErrorKey {
  const status = readErrorStatus(error)
  const message = readErrorMessage(error).toLowerCase()

  if (isNetworkError(message)) {
    return "errors.network"
  }

  if (isRateLimitError(status, message)) {
    return "errors.rateLimited"
  }

  if (status === 401 || status === 403) {
    return "errors.unauthorized"
  }

  if (status === 404 || message.includes("not found")) {
    return "notifications.errors.notFound"
  }

  return "notifications.errors.generic"
}

export function mapGiftApiError(error: unknown): GiftUserErrorKey {
  const status = readErrorStatus(error)
  const message = readErrorMessage(error).toLowerCase()

  if (isNetworkError(message)) {
    return "errors.network"
  }

  if (isRateLimitError(status, message)) {
    return "errors.rateLimited"
  }

  if (status === 401 || status === 403) {
    return "errors.unauthorized"
  }

  if (message.includes("already used") || message.includes("uses exhausted")) {
    return "gifts.errors.alreadyUsed"
  }

  if (message.includes("expired")) {
    return "gifts.errors.expiredCode"
  }

  if (message.includes("invalid") || message.includes("not found") || message.includes("code")) {
    return "gifts.errors.invalidCode"
  }

  return "gifts.errors.generic"
}
