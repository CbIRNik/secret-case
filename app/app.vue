<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { Toaster } from 'vue-sonner'
import 'vue-sonner/style.css'

const route = useRoute()
const { t, locale, setLocale, availableLocales } = useI18n()
const { activeMode } = useTheme()
const localeCookie = useCookie<string>('spinberry-locale', {
  sameSite: 'lax',
  path: '/',
})
const supportedLocales = new Set(availableLocales as string[])

const persistedLocale = localeCookie.value
if (
  persistedLocale &&
  persistedLocale !== locale.value &&
  supportedLocales.has(persistedLocale)
) {
  await setLocale(persistedLocale as typeof locale.value)
}

watch(
  locale,
  (nextLocale) => {
    localeCookie.value = nextLocale
    if (import.meta.client) {
      window.localStorage.setItem('spinberry-locale', nextLocale)
    }
  },
  { immediate: true },
)

onMounted(() => {
  const storedLocale = window.localStorage.getItem('spinberry-locale')
  if (
    storedLocale &&
    storedLocale !== locale.value &&
    supportedLocales.has(storedLocale)
  ) {
    void setLocale(storedLocale as typeof locale.value)
  }
})

const routeTitleKey = computed(() => {
  const path = route.path

  if (path === '/') return 'seo.route.home'
  if (path.startsWith('/catalog')) return 'seo.route.catalog'
  if (path.startsWith('/spin/compose')) return 'seo.route.spin'
  if (path.startsWith('/profile/history')) return 'seo.route.history'
  if (path.startsWith('/profile')) return 'seo.route.profile'
  if (path.startsWith('/gifts/redeem')) return 'seo.route.redeem'
  if (path.startsWith('/issuer/gifts')) return 'seo.route.issue'
  if (path.startsWith('/seller/catalog')) return 'seo.route.seller'
  if (path.startsWith('/moderation/catalog')) return 'seo.route.moderation'
  if (path.startsWith('/admin')) return 'seo.route.admin'
  return 'seo.defaultTitle'
})

const currentTitle = computed(() => `${t(routeTitleKey.value)} · ${t('common.appName')}`)
const currentDescription = computed(() => t('seo.defaultDescription'))
const currentThemeColor = computed(() => (activeMode.value === 'dark' ? '#15121e' : '#f4f3f8'))

useHead(() => ({
  htmlAttrs: {
    lang: locale.value,
  },
  title: currentTitle.value,
  meta: [
    { name: 'description', content: currentDescription.value },
    { property: 'og:title', content: currentTitle.value },
    { property: 'og:description', content: currentDescription.value },
    { property: 'og:type', content: 'website' },
    { property: 'og:locale', content: locale.value },
    { name: 'theme-color', content: currentThemeColor.value },
  ],
  link: [
    { rel: 'manifest', href: '/manifest.webmanifest' },
  ],
  script: [
    {
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: t('common.appName'),
        applicationCategory: 'GameApplication',
        operatingSystem: 'Web',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'RUB',
        },
      }),
    },
  ],
}))
</script>

<template>
  <a href="#app-content" class="skip-link">
    {{ t('a11y.skipToContent') }}
  </a>
  <NuxtLayout>
    <NuxtRouteAnnouncer />
    <NuxtPage />
  </NuxtLayout>
  <ClientOnly>
    <Toaster
      :key="`toaster-${activeMode}`"
      position="top-right"
      :rich-colors="true"
      :theme="activeMode"
      :close-button="true"
    />
  </ClientOnly>
</template>
