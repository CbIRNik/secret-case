import { defineStore } from "pinia"
import type { GiftCodeResponse } from "~~/core/contracts/api"
import { mapGiftApiError } from "~~/core/errors/user-facing"
import { refreshNotificationsAfterAction } from "./notifications-actions"
import { getCoreApi, makeIdempotencyKey } from "./shared"

export const useGiftCodesStore = defineStore("giftCodes", () => {
  const api = getCoreApi()

  const createdGift = ref<GiftCodeResponse | null>(null)
  const redeemedGift = ref<GiftCodeResponse | null>(null)
  const giftError = ref<string | null>(null)
  const creating = ref(false)
  const redeeming = ref(false)

  async function createGift(payload: {
    maxUses: number
    discountBerries: number
    ttlHours?: number
  }) {
    creating.value = true
    giftError.value = null
    createdGift.value = null
    try {
      createdGift.value = await api.gifts.create(payload)
      return createdGift.value
    } catch (error) {
      giftError.value = mapGiftApiError(error)
      throw error
    } finally {
      creating.value = false
    }
  }

  async function redeemGift(code: string) {
    redeeming.value = true
    giftError.value = null
    redeemedGift.value = null
    try {
      redeemedGift.value = await api.gifts.redeem(
        code,
        makeIdempotencyKey("gift_redeem"),
      )
      await refreshNotificationsAfterAction()
      return redeemedGift.value
    } catch (error) {
      giftError.value = mapGiftApiError(error)
      throw error
    } finally {
      redeeming.value = false
    }
  }

  return {
    createdGift,
    redeemedGift,
    giftError,
    creating,
    redeeming,
    createGift,
    redeemGift,
  }
})
