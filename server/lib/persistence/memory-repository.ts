import {
  blockUser,
  commitTopup,
  createSession,
  createTopup,
  createAuditLog,
  createUser,
  findSession,
  findTopup,
  findUserByEmail,
  findUserById,
  getSpinById,
  getIdempotency,
  getWallet,
  listStaleTopups,
  listSpins,
  listUsers,
  listUserTopups,
  sumUserTopupsAmountMoneyMinor,
  listWalletEntries,
  pushSpin,
  pushWalletEntry,
  saveIdempotency,
  setTopupPaymentContext,
  updateTopupStatus,
} from "../m1-store"
import type { GiftRecord, PersistenceRepository, PromoRecord } from "./contract"
import type { NotificationRecord } from "../m1-types"

type MemoryDiscountState = {
  promoRecords: Map<string, PromoRecord>
  giftRecords: Map<string, GiftRecord>
  giftRedemptions: Map<string, Set<string>>
  notificationsByUser: Map<string, NotificationRecord[]>
  notificationSeq: number
}

declare global {
  // Keep discount code state stable across hot reloads.
  // eslint-disable-next-line no-var
  var __sbMemoryDiscountState: MemoryDiscountState | undefined
}

const state: MemoryDiscountState = globalThis.__sbMemoryDiscountState ?? {
  promoRecords: new Map<string, PromoRecord>([
    [
      "WELCOME10",
      {
        code: "WELCOME10",
        type: "PERCENT",
        value: 10,
        active: true,
        usesCount: 0,
      },
    ],
    [
      "BERRY30",
      {
        code: "BERRY30",
        type: "FIXED_BERRIES",
        value: 30,
        active: true,
        usesCount: 0,
      },
    ],
  ]),
  giftRecords: new Map<string, GiftRecord>([
    [
      "GIFT50",
      {
        code: "GIFT50",
        issuerId: "seed",
        discountBerries: 50,
        maxUses: 1,
        usesCount: 0,
        active: true,
        expiresAt: null,
        createdAt: new Date().toISOString(),
      },
    ],
  ]),
  giftRedemptions: new Map<string, Set<string>>(),
  notificationsByUser: new Map<string, NotificationRecord[]>(),
  notificationSeq: 0,
}

globalThis.__sbMemoryDiscountState = state

const normalizeCode = (code: string) => code.trim().toUpperCase()
const nextNotificationId = () => `ntf_${Date.now()}_${++state.notificationSeq}`

export const memoryRepository: PersistenceRepository = {
  createUser: async (input) => createUser(input),
  findUserById: async (userId) => findUserById(userId),
  findUserByEmail: async (email) => findUserByEmail(email),
  listUsers: async () => listUsers(),
  blockUser: async (userId) => blockUser(userId),
  createSession: async (userId) => createSession(userId),
  findSession: async (token) => findSession(token),
  getWallet: async (userId) => getWallet(userId),
  listWalletEntries: async (userId) => listWalletEntries(userId),
  pushWalletEntry: async (userId, input) => pushWalletEntry(userId, input),
  createTopup: async (input) => createTopup(input),
  findTopup: async (topupId) => findTopup(topupId),
  commitTopup: async (topupId) => commitTopup(topupId),
  setTopupPaymentContext: async (topupId, input) =>
    setTopupPaymentContext({
      topupId,
      ...input,
    }),
  updateTopupStatus: async (topupId, status) => updateTopupStatus(topupId, status),
  listUserTopups: async (userId, input) => listUserTopups(userId, input),
  sumUserTopupsAmountMoneyMinor: async (userId, input) =>
    sumUserTopupsAmountMoneyMinor(userId, input),
  listStaleTopups: async (input) => listStaleTopups(input),
  getIdempotency: async (route, userId, key) =>
    getIdempotency(route, userId, key),
  saveIdempotency: async (record) => {
    saveIdempotency(record)
  },
  pushSpin: async (input) => pushSpin(input),
  listSpins: async (userId) => listSpins(userId),
  getSpinById: async (userId, spinId) => getSpinById(userId, spinId),

  findPromoByCode: async (code) =>
    state.promoRecords.get(normalizeCode(code)) ?? null,
  incrementPromoUses: async (code) => {
    const promo = state.promoRecords.get(normalizeCode(code))
    if (promo) {
      promo.usesCount += 1
    }
  },

  findGiftByCode: async (code) =>
    state.giftRecords.get(normalizeCode(code)) ?? null,
  createGiftCode: async (input) => {
    const gift: GiftRecord = {
      code: normalizeCode(input.code),
      issuerId: input.issuerId,
      discountBerries: input.discountBerries,
      maxUses: input.maxUses,
      usesCount: 0,
      active: true,
      expiresAt: input.expiresAt,
      createdAt: new Date().toISOString(),
    }
    state.giftRecords.set(gift.code, gift)
    return gift
  },
  hasGiftRedemption: async (code, userId) => {
    const users =
      state.giftRedemptions.get(normalizeCode(code)) ?? new Set<string>()
    return users.has(userId)
  },
  markGiftRedeemed: async (code, userId) => {
    const normalized = normalizeCode(code)
    const users = state.giftRedemptions.get(normalized) ?? new Set<string>()
    users.add(userId)
    state.giftRedemptions.set(normalized, users)

    const gift = state.giftRecords.get(normalized)
    if (gift) {
      gift.usesCount += 1
    }
  },
  createNotification: async (input) => {
    const row: NotificationRecord = {
      id: nextNotificationId(),
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
      metadata: input.metadata,
      read: false,
      readAt: null,
      createdAt: new Date().toISOString(),
    }
    const existing = state.notificationsByUser.get(input.userId) ?? []
    existing.unshift(row)
    state.notificationsByUser.set(input.userId, existing)
    return row
  },
  listNotifications: async (userId, options) => {
    const items = state.notificationsByUser.get(userId) ?? []
    const filtered = options?.unreadOnly ? items.filter((item) => !item.read) : items
    const limit = options?.limit && options.limit > 0 ? options.limit : 20
    const offset = options?.offset && options.offset > 0 ? options.offset : 0
    return filtered.slice(offset, offset + limit)
  },
  markNotificationAsRead: async (userId, notificationId) => {
    const items = state.notificationsByUser.get(userId) ?? []
    const target = items.find((item) => item.id === notificationId) ?? null
    if (!target) {
      return null
    }
    if (!target.read) {
      target.read = true
      target.readAt = new Date().toISOString()
    }
    return target
  },
  markAllNotificationsAsRead: async (userId) => {
    const items = state.notificationsByUser.get(userId) ?? []
    const now = new Date().toISOString()
    let updatedCount = 0
    for (const item of items) {
      if (!item.read) {
        item.read = true
        item.readAt = now
        updatedCount += 1
      }
    }
    return updatedCount
  },
  getUnreadNotificationsCount: async (userId) => {
    const items = state.notificationsByUser.get(userId) ?? []
    return items.filter((item) => !item.read).length
  },
  getNotificationsCount: async (userId, options) => {
    const items = state.notificationsByUser.get(userId) ?? []
    if (options?.unreadOnly) {
      return items.filter((item) => !item.read).length
    }
    return items.length
  },
  createAuditLog: async (input) => {
    createAuditLog(input)
  },
}
