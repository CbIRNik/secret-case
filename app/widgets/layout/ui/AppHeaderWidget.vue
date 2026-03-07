<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Menu, CircleUser, Cherry, LogOut, User, History, Settings, Languages, Bell } from 'lucide-vue-next'
import { appNavLinks } from '~~/app/shared/config/navigation'
import { Button } from '~/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from '~/components/ui/sheet'
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '~/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'

const core = useCore()
const sessionStore = core.stores.session()
const notificationsStore = core.stores.notifications()
const route = useRoute()
const { t, locale } = useI18n()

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
  })
})

const userInitials = computed(() => {
  if (!sessionStore.user) return ''
  const name = sessionStore.user.name || sessionStore.user.email || sessionStore.user.id
  return name.slice(0, 2).toUpperCase()
})

const unreadNotifications = computed(() => notificationsStore.unreadCount)
const hasNotifications = computed(() => notificationsStore.items.length > 0)

function toggleLocale() {
  locale.value = locale.value === 'ru' ? 'en' : 'ru'
}

onMounted(() => {
  void sessionStore.ensureSessionLoaded().then((ok) => {
    if (ok) {
      void notificationsStore.refresh()
    }
  })
})

watch(
  () => sessionStore.user?.id,
  (userId) => {
    if (userId) {
      void notificationsStore.refresh()
      return
    }
    notificationsStore.reset()
  },
  { immediate: true },
)
</script>

<template>
  <header class="sticky top-0 z-40 w-full border-b border-border/40 bg-background/90 backdrop-blur-xl supports-backdrop-filter:bg-background/70">
    <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
      <div class="flex items-center gap-8">
        <NuxtLink to="/" class="group flex items-center gap-2.5 transition-opacity hover:opacity-90">
          <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
            <Cherry class="size-5" />
          </div>
          <div class="hidden sm:block">
            <span class="text-lg font-bold tracking-tight">{{ t('common.appName') }}</span>
            <span class="ml-1.5 text-xs font-medium text-muted-foreground">beta</span>
          </div>
        </NuxtLink>

        <nav class="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          <NuxtLink
            v-for="item in visibleNavLinks"
            :key="item.to"
            :to="item.to"
            class="relative rounded-lg px-3 py-2 text-sm font-medium transition-colors"
            :class="[
              route.path === item.to
                ? 'bg-primary/8 text-primary'
                : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
            ]"
            :aria-current="route.path === item.to ? 'page' : undefined"
          >
            {{ t(item.labelKey) }}
            <span
              v-if="route.path === item.to"
              class="absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-primary"
            />
          </NuxtLink>
        </nav>
      </div>

      <div class="flex items-center gap-3">
        <Button variant="ghost" size="icon" class="h-9 w-9" :aria-label="`Switch language (${locale})`" @click="toggleLocale">
          <Languages class="size-4" />
        </Button>

        <DropdownMenu v-if="sessionStore.user">
          <DropdownMenuTrigger as-child>
            <Button variant="ghost" size="icon" class="relative h-9 w-9" aria-label="Notifications">
              <Bell class="size-4" />
              <span
                v-if="unreadNotifications > 0"
                class="absolute right-1 top-1 h-2 w-2 rounded-full bg-destructive"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-80">
            <DropdownMenuLabel class="flex items-center justify-between">
              <span>Notifications</span>
              <span class="text-xs text-muted-foreground">{{ unreadNotifications }} unread</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <template v-if="hasNotifications">
              <DropdownMenuItem
                v-for="item in notificationsStore.items"
                :key="item.id"
                class="items-start gap-2 py-2"
                @select.prevent="item.read ? undefined : notificationsStore.markRead(item.id)"
              >
                <div class="mt-1 h-2 w-2 rounded-full" :class="item.read ? 'bg-muted' : 'bg-primary'" />
                <div class="flex min-w-0 flex-1 flex-col">
                  <p class="truncate text-sm font-medium">{{ item.title }}</p>
                  <p class="line-clamp-2 text-xs text-muted-foreground">{{ item.body }}</p>
                </div>
              </DropdownMenuItem>
            </template>
            <DropdownMenuItem v-else disabled>
              No notifications yet
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <NuxtLink
          v-if="sessionStore.wallet"
          to="/profile"
          class="wallet-balance group"
        >
          <Cherry class="size-4 transition-transform group-hover:scale-110" />
          <span class="tabular-nums">{{ sessionStore.wallet.balanceBerries.toLocaleString() }}</span>
        </NuxtLink>

        <ClientOnly>
          <template #fallback>
            <div class="h-9 w-9 animate-pulse rounded-full bg-muted" />
          </template>

          <template v-if="sessionStore.user">
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button variant="ghost" size="icon" class="relative h-9 w-9 rounded-full" :aria-label="t('nav.profile')">
                  <Avatar class="h-9 w-9 border-2 border-primary/20">
                    <AvatarImage v-if="sessionStore.user.image" :src="sessionStore.user.image" :alt="sessionStore.user.name" />
                    <AvatarFallback class="bg-primary/10 text-xs font-semibold text-primary">
                      {{ userInitials }}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" class="w-56">
                <DropdownMenuLabel class="font-normal">
                  <div class="flex flex-col space-y-1">
                    <p class="text-sm font-medium">{{ sessionStore.user.name || 'User' }}</p>
                    <p class="text-xs text-muted-foreground">{{ sessionStore.user.email }}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem as-child>
                  <NuxtLink to="/profile" class="flex items-center gap-2">
                    <User class="size-4" />
                    <span>{{ t('nav.profile') }}</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuItem as-child>
                  <NuxtLink to="/profile/history" class="flex items-center gap-2">
                    <History class="size-4" />
                    <span>{{ t('nav.spinHistory') }}</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuItem
                  v-if="sessionStore.user.roles?.includes('ADMIN')"
                  as-child
                >
                  <NuxtLink to="/admin/dashboard" class="flex items-center gap-2">
                    <Settings class="size-4" />
                    <span>{{ t('nav.adminSettings') }}</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem as-child>
                  <a href="/api/auth/sign-out" class="flex items-center gap-2 text-destructive">
                    <LogOut class="size-4" />
                    <span>{{ t('nav.logout') }}</span>
                  </a>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </template>

          <template v-else>
            <Dialog>
              <DialogTrigger as-child>
                <Button class="h-9 gap-2 shadow-sm">
                  <CircleUser class="size-4" />
                  <span class="hidden sm:inline">{{ t('nav.signIn') }}</span>
                </Button>
              </DialogTrigger>
              <DialogContent class="sm:max-w-md">
                <DialogHeader class="text-center sm:text-left">
                  <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground sm:mx-0">
                    <Cherry class="size-6" />
                  </div>
                  <DialogTitle class="text-xl">Welcome to SpinBerry</DialogTitle>
                  <DialogDescription>
                    Sign in to build cases, spin for prizes, and manage your berry wallet.
                  </DialogDescription>
                </DialogHeader>

                <div class="flex flex-col gap-3 py-6">
                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-google" href="/api/v1/auth/mock-login?provider=google">
                      Continue with Google
                    </a>
                  </Button>

                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-github" href="/api/v1/auth/mock-login?provider=github">
                      Continue with GitHub
                    </a>
                  </Button>

                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-yandex" href="/api/v1/auth/mock-login?provider=yandex">
                      Continue with Yandex
                    </a>
                  </Button>

                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-telegram" href="/api/v1/auth/mock-login?provider=telegram">
                      Continue with Telegram
                    </a>
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </template>
        </ClientOnly>

        <Sheet>
          <SheetTrigger as-child>
            <Button variant="ghost" size="icon" class="h-9 w-9 md:hidden" aria-label="Open menu">
              <Menu class="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" class="w-72">
            <SheetHeader class="border-b pb-4 text-left">
              <SheetTitle class="flex items-center gap-2.5">
                <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Cherry class="size-5" />
                </div>
                <span class="text-lg font-bold">{{ t('common.appName') }}</span>
              </SheetTitle>
            </SheetHeader>
            <nav class="mt-6 flex flex-col gap-1" aria-label="Mobile navigation">
              <NuxtLink
                v-for="item in visibleNavLinks"
                :key="item.to"
                :to="item.to"
                class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                :class="route.path === item.to ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'"
              >
                {{ t(item.labelKey) }}
              </NuxtLink>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  </header>
</template>
