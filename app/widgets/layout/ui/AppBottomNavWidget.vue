<script setup lang="ts">
import { computed, onMounted, ref, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { Home, History, Sparkles, Store, ShieldCheck, Settings2 } from 'lucide-vue-next'
import { appNavLinks } from '~~/app/shared/config/navigation'

const core = useCore()
const sessionStore = core.stores.session()
const spinStore = core.stores.spinComposer()
const route = useRoute()
const { t } = useI18n()
const spinSelectedCount = computed(() => spinStore.selectedCount)
const isClientMounted = ref(false)

const iconByRoute: Record<string, Component> = {
  '/catalog': Home,
  '/spin/compose': Sparkles,
  '/profile/history': History,
  '/seller/catalog': Store,
  '/moderation/catalog': ShieldCheck,
  '/admin/dashboard': Settings2,
}

const visibleNavLinks = computed(() => {
  const roles = sessionStore.user?.roles ?? []

  return appNavLinks.filter((item) => {
    if (item.requiresAuth && !sessionStore.isAuthenticated) {
      return false
    }

    if (!item.roles || item.roles.length === 0) {
      return true
    }

    return roles.some((role: string) => item.roles?.includes(role as 'BUYER' | 'SELLER' | 'MODERATOR' | 'ADMIN'))
  }).slice(0, 5)
})

onMounted(() => {
  isClientMounted.value = true
})
</script>

<template>
  <nav
    class="fixed bottom-0 left-1/2 z-40 w-full -translate-x-1/2 border-t bg-background/95 py-1 backdrop-blur md:hidden"
    :aria-label="t('a11y.bottomNavigation')"
  >
    <ul class="mx-auto flex w-full max-w-md items-stretch justify-center gap-1 px-2">
      <li
        v-for="item in visibleNavLinks"
        :key="item.to"
        class="w-full max-w-20 min-w-0"
      >
        <NuxtLink
          :to="item.to"
          class="relative flex min-h-14 min-w-14 flex-col items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          :class="route.path === item.to ? 'bg-primary/10 text-primary' : 'text-muted-foreground'"
          :aria-current="route.path === item.to ? 'page' : undefined"
        >
          <component :is="iconByRoute[item.to]" class="size-4" />
          <span
            v-if="item.to === '/spin/compose' && isClientMounted && spinSelectedCount > 0"
            data-testid="bottom-nav-spin-count"
            class="absolute right-2 top-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary"
          >
            {{ spinSelectedCount }}
          </span>
          <span class="truncate text-center">{{ t(item.labelKey) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
