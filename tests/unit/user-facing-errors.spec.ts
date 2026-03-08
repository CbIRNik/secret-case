import {
  mapGiftApiError,
  mapNotificationApiError,
  mapSpinApiError,
  mapTopupApiError,
  readErrorMessage,
  sanitizeTransportErrorMessage,
} from "~~/core/errors/user-facing"

describe("user-facing error mapping", () => {
  it("sanitizes transport prefixes from raw fetch errors", () => {
    const raw = 'Error: [POST] "/api/v1/wallet/topups": 429 Too many mutation requests'
    expect(sanitizeTransportErrorMessage(raw)).toBe("429 Too many mutation requests")
  })

  it("maps spin rate limit errors to a friendly key", () => {
    const error = new Error('Error: [POST] "/api/v1/spins": 429 Too many mutation requests')
    expect(mapSpinApiError(error)).toBe("spin.errors.rateLimited")
  })

  it("maps code-not-found spin errors to invalid code", () => {
    const error = { statusCode: 422, data: { statusMessage: "Code not found" } }
    expect(mapSpinApiError(error)).toBe("spin.errors.invalidCode")
  })

  it("maps topup limits to dedicated keys", () => {
    const dailyLimitError = { statusCode: 422, data: { statusMessage: "Daily topup limit exceeded (10000)" } }
    expect(mapTopupApiError(dailyLimitError)).toBe("profile.panel.topup.errors.dailyLimit")
  })

  it("maps notifications 404 errors to not-found key", () => {
    const error = { statusCode: 404, data: { statusMessage: "Notification not found" } }
    expect(mapNotificationApiError(error)).toBe("notifications.errors.notFound")
  })

  it("maps gift invalid code errors to dedicated key", () => {
    const error = { statusCode: 422, data: { statusMessage: "Invalid code" } }
    expect(mapGiftApiError(error)).toBe("gifts.errors.invalidCode")
  })

  it("prefers server message over raw transport error", () => {
    const error = {
      message: 'Error: [POST] "/api/v1/gifts/redeem": Request failed',
      data: { statusMessage: "Code not found" },
    }
    expect(readErrorMessage(error)).toBe("Code not found")
  })
})
