export function usePriceDisplay() {
  const runtimeConfig = useRuntimeConfig()
  const { locale, t } = useI18n()

  const berriesPerRuble = computed(() => {
    const parsedRate = Number(runtimeConfig.public.walletBerriesRate)
    return Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 10
  })

  function formatRubFromMinor(value: number) {
    return new Intl.NumberFormat(locale.value, {
      style: 'currency',
      currency: 'RUB',
    }).format(value / 100)
  }

  function berriesFromMinor(value: number) {
    return value / 100 / berriesPerRuble.value
  }

  function formatBerriesFromMinor(value: number, maximumFractionDigits = 2) {
    return `${new Intl.NumberFormat(locale.value, {
      maximumFractionDigits,
    }).format(berriesFromMinor(value))} ${t('common.currencyBerries')}`
  }

  function formatDualPriceMinor(value: number) {
    return `${formatRubFromMinor(value)} · ${formatBerriesFromMinor(value)}`
  }

  return {
    berriesPerRuble,
    berriesFromMinor,
    formatRubFromMinor,
    formatBerriesFromMinor,
    formatDualPriceMinor,
  }
}
