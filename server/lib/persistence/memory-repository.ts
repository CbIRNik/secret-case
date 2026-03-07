import {
  commitTopup,
  createSession,
  createTopup,
  createUser,
  findSession,
  findTopup,
  findUserByEmail,
  findUserById,
  getIdempotency,
  getWallet,
  listSpins,
  listWalletEntries,
  pushSpin,
  pushWalletEntry,
  saveIdempotency,
} from "../m1-store"
import type { GiftRecord, PersistenceRepository, PromoRecord } from "./contract"

type MemoryDiscountState = {
  promoRecords: Map<string, PromoRecord>
  giftRecords: Map<string, GiftRecord>
  giftRedemptions: Map<string, Set<string>>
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
}

globalThis.__sbMemoryDiscountState = state

const normalizeCode = (code: string) => code.trim().toUpperCase()

export const memoryRepository: PersistenceRepository = {
  createUser: async (input) => createUser(input),
  findUserById: async (userId) => findUserById(userId),
  findUserByEmail: async (email) => findUserByEmail(email),
  createSession: async (userId) => createSession(userId),
  findSession: async (token) => findSession(token),
  getWallet: async (userId) => getWallet(userId),
  listWalletEntries: async (userId) => listWalletEntries(userId),
  pushWalletEntry: async (userId, input) => pushWalletEntry(userId, input),
  createTopup: async (input) => createTopup(input),
  findTopup: async (topupId) => findTopup(topupId),
  commitTopup: async (topupId) => commitTopup(topupId),
  getIdempotency: async (route, userId, key) =>
    getIdempotency(route, userId, key),
  saveIdempotency: async (record) => {
    saveIdempotency(record)
  },
  pushSpin: async (input) => pushSpin(input),
  listSpins: async (userId) => listSpins(userId),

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
}
