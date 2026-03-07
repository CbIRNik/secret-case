<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { Home, History, Sparkles, Store, ShieldCheck, Settings2 } from 'lucide-vue-next'
import { appNavLinks } from '~~/app/shared/config/navigation'

const core = useCore()
const sessionStore = core.stores.session()
const route = useRoute()
const { t } = useI18n()

const iconByRoute: Record<string, Component> = {
  '/': Home,
  '/spin/compose': Sparkles,
  '/profile/history': History,
  '/seller/catalog': Store,
  '/moderation/catalog': ShieldCheck,
  '/admin/settings': Settings2,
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
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-2 py-1 backdrop-blur md:hidden"
    :aria-label="t('a11y.bottomNavigation')"
  >
    <ul class="grid grid-cols-5 gap-1">
      <li v-for="item in visibleNavLinks" :key="item.to">
        <NuxtLink
          :to="item.to"
          class="flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-medium"
          :class="route.path === item.to ? 'bg-primary/10 text-primary' : 'text-muted-foreground'"
          :aria-current="route.path === item.to ? 'page' : undefined"
        >
          <component :is="iconByRoute[item.to]" class="size-4" />
          <span>{{ t(item.labelKey) }}</span>
        </NuxtLink>
      </li>
    </ul>
  </nav>
</template>
