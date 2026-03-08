type LocalizedNotification = {
  type: string
  title: string
  body: string
  metadata?: Record<string, unknown> | null
  createdAt: string
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

const supportedTypes = new Set([
  'WELCOME',
  'SPIN_RESULT',
  'GIFT_REDEEMED',
  'MODERATION_DECISION',
  'GROUP_DRAW_FINALIZED',
  'WALLET_TOPUP_CONFIRMED',
] as const)

export function useNotificationCopy() {
  const { t, locale } = useI18n()

  function getTypeKey(type: string) {
    if (supportedTypes.has(type as never)) {
      return `notifications.types.${type}`
    }
    return null
  }

  function getTitle(item: LocalizedNotification) {
    const typeKey = getTypeKey(item.type)
    if (typeKey) {
      return t(typeKey)
    }
    return item.title
  }

  function getBody(item: LocalizedNotification) {
    const metadata = asRecord(item.metadata)
    if (!metadata) {
      return item.body
    }

    if (item.type === 'SPIN_RESULT') {
      const winningTitle = asString(metadata.winningTitle)
      const finalPriceBerries = asNumber(metadata.finalPriceBerries)
      if (winningTitle && finalPriceBerries !== null) {
        return t('notifications.body.SPIN_RESULT', { winningTitle, finalPriceBerries })
      }
    }

    if (item.type === 'GIFT_REDEEMED') {
      const code = asString(metadata.code)
      const discountBerries = asNumber(metadata.discountBerries)
      if (code && discountBerries !== null) {
        return t('notifications.body.GIFT_REDEEMED', { code, discountBerries })
      }
    }

    if (item.type === 'MODERATION_DECISION') {
      const changeRequestId = asString(metadata.changeRequestId)
      const decision = asString(metadata.decision)
      const reason = asString(metadata.reason)
      if (changeRequestId && decision === 'APPROVED') {
        return t('notifications.body.MODERATION_DECISION_APPROVED', { changeRequestId })
      }
      if (changeRequestId && decision === 'REJECTED') {
        const reasonSuffix = reason ? ` ${reason}` : ''
        return t('notifications.body.MODERATION_DECISION_REJECTED', { changeRequestId, reason: reasonSuffix })
      }
    }

    if (item.type === 'GROUP_DRAW_FINALIZED') {
      const title = asString(metadata.title)
      if (title) {
        return t('notifications.body.GROUP_DRAW_FINALIZED', { title })
      }
    }

    if (item.type === 'WALLET_TOPUP_CONFIRMED') {
      const topupId = asString(metadata.topupId)
      const berriesCredited = asNumber(metadata.berriesCredited)
      if (topupId && berriesCredited !== null) {
        return t('notifications.body.WALLET_TOPUP_CONFIRMED', { topupId, berriesCredited })
      }
    }

    if (item.type === 'WELCOME') {
      return t('notifications.body.WELCOME')
    }

    return item.body
  }

  function getTypeLabel(item: LocalizedNotification) {
    const typeKey = getTypeKey(item.type)
    return typeKey ? t(typeKey) : item.type
  }

  function formatDate(date: string) {
    return new Intl.DateTimeFormat(locale.value, {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(date))
  }

  return {
    getTitle,
    getBody,
    getTypeLabel,
    formatDate,
  }
}
