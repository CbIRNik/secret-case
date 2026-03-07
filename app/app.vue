<script setup lang="ts">
import { computed } from 'vue'
import AppToastViewport from '~~/app/widgets/layout/ui/AppToastViewport.vue'

const route = useRoute()
const { t, locale } = useI18n()

const routeTitleKey = computed(() => {
  const path = route.path

  if (path === '/') return 'seo.route.home'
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
    { name: 'theme-color', content: '#c33865' },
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
  <AppToastViewport />
</template>
