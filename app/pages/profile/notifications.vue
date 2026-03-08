<script setup lang="ts">
import { ArrowLeft, Bell } from 'lucide-vue-next'
import { Button } from '~/components/ui/button'
import { Badge } from '~/components/ui/badge'
import { Card, CardContent } from '~/components/ui/card'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '~/components/ui/pagination'

const core = useCore()
const notificationsStore = core.stores.notifications()
const router = useRouter()
const { t, te } = useI18n()
const {
  getTitle: getNotificationTitle,
  getBody: getNotificationBody,
  getTypeLabel: getNotificationTypeLabel,
  formatDate,
} = useNotificationCopy()
const { pushToast } = useAppToast()

const filter = ref<'all' | 'unread'>('all')
const readingIds = ref<string[]>([])
const currentPage = ref(1)
const pageSize = 5
const hasLoaded = ref(false)

const pagedItems = computed(() => notificationsStore.items)
const totalItems = computed(() => notificationsStore.total)
const totalPages = computed(() =>
  Math.max(1, Math.ceil(totalItems.value / pageSize)),
)

const hasUnread = computed(() => notificationsStore.unreadCount > 0)

function isReading(id: string) {
  return readingIds.value.includes(id)
}

async function refresh(page = currentPage.value) {
  const safePage = Math.max(1, page)

  await notificationsStore.refresh({
    unreadOnly: filter.value === 'unread',
    page: safePage,
    pageSize,
  })

  hasLoaded.value = true

  const boundedPage = Math.min(safePage, totalPages.value)
  if (boundedPage !== safePage) {
    currentPage.value = boundedPage
    return
  }

  currentPage.value = safePage
}

async function handleMarkRead(id: string) {
  if (isReading(id)) return
  const item = notificationsStore.items.find((entry) => entry.id === id)
  if (!item || item.read) return

  readingIds.value = [...readingIds.value, id]
  try {
    await notificationsStore.markRead(id)
    await refresh()
  } catch (error) {
    const errorKey = notificationsStore.errorText ?? (error as Error).message
    pushToast({
      title: t('toast.requestFailed'),
      description: te(errorKey) ? t(errorKey) : t('notifications.errors.generic'),
      variant: 'destructive',
    })
  } finally {
    readingIds.value = readingIds.value.filter((entry) => entry !== id)
  }
}

async function handleMarkAllRead() {
  if (!hasUnread.value || notificationsStore.markAllLoading) return
  try {
    await notificationsStore.markAllRead()
    await refresh()
  } catch {
    const errorKey = notificationsStore.errorText ?? 'notifications.errors.generic'
    pushToast({
      title: t('toast.requestFailed'),
      description: te(errorKey) ? t(errorKey) : t('notifications.errors.generic'),
      variant: 'destructive',
    })
  }
}

definePageMeta({
  middleware: ['auth'],
})

watch(filter, () => {
  currentPage.value = 1
  void refresh(1)
})

watch(currentPage, (value, previous) => {
  if (value === previous) {
    return
  }
  void refresh(value)
})

onMounted(() => {
  void refresh(1)
})
</script>

<template>
  <main class="min-h-screen pb-12">
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            class="h-8 w-8"
            @click="router.back()"
          >
            <ArrowLeft class="size-4" />
          </Button>
          <div>
            <h1 class="text-lg font-semibold">{{ t('profile.notifications.title') }}</h1>
            <p class="text-xs text-muted-foreground">{{ t('profile.notifications.subtitle') }}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <Badge variant="secondary" class="tabular-nums">
            {{ t('profile.notifications.unreadCount', { count: notificationsStore.unreadCount }) }}
          </Badge>
          <Badge variant="outline" class="tabular-nums">
            {{ t('profile.notifications.loadedCount', { count: totalItems }) }}
          </Badge>
        </div>

        <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <Button
            data-testid="profile-notifications-filter-all"
            :variant="filter === 'all' ? 'default' : 'outline'"
            size="sm"
            class="flex-1 sm:flex-none"
            @click="filter = 'all'"
          >
            {{ t('profile.notifications.filters.all') }}
          </Button>
          <Button
            data-testid="profile-notifications-filter-unread"
            :variant="filter === 'unread' ? 'default' : 'outline'"
            size="sm"
            class="flex-1 sm:flex-none"
            @click="filter = 'unread'"
          >
            {{ t('profile.notifications.filters.unread') }}
          </Button>
          <Button
            v-if="hasUnread"
            data-testid="profile-notifications-mark-all"
            variant="outline"
            size="sm"
            class="w-full sm:w-auto"
            :disabled="notificationsStore.markAllLoading"
            @click="handleMarkAllRead"
          >
            {{ notificationsStore.markAllLoading ? t('profile.notifications.actions.marking') : t('profile.notifications.actions.markAllRead') }}
          </Button>
        </div>
      </div>

      <section v-if="pagedItems.length" class="space-y-3">
        <Card
          v-for="item in pagedItems"
          :key="item.id"
          class="surface-panel overflow-hidden"
          :data-testid="`profile-notification-row-${item.id}`"
        >
          <CardContent class="p-4">
            <div class="flex items-start gap-3">
              <div class="mt-1 h-2.5 w-2.5 rounded-full" :class="item.read ? 'bg-muted' : 'bg-primary'" />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p class="font-semibold leading-snug">{{ getNotificationTitle(item) }}</p>
                    <p class="mt-0.5 text-xs text-muted-foreground">{{ formatDate(item.createdAt) }}</p>
                  </div>
                  <Badge :variant="item.read ? 'outline' : 'secondary'">
                    {{ item.read ? t('profile.notifications.status.read') : t('profile.notifications.status.unread') }}
                  </Badge>
                </div>
                <p class="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{{ getNotificationBody(item) }}</p>
                <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span class="break-words">{{ t('profile.notifications.type', { type: getNotificationTypeLabel(item) }) }}</span>
                  <Button
                    v-if="!item.read"
                    variant="ghost"
                    size="sm"
                    class="h-7 px-2 text-xs"
                    :disabled="isReading(item.id)"
                    :data-testid="`profile-notification-read-${item.id}`"
                    @click="handleMarkRead(item.id)"
                  >
                    {{ isReading(item.id) ? t('profile.notifications.actions.updating') : t('profile.notifications.actions.markRead') }}
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Pagination
          v-if="totalPages > 1"
          v-model:page="currentPage"
          :items-per-page="pageSize"
          :total="totalItems"
          :sibling-count="1"
          show-edges
          data-testid="profile-notifications-pagination"
        >
          <PaginationContent v-slot="{ items }">
            <PaginationPrevious />
            <template v-for="(item, index) in items" :key="index">
              <PaginationItem
                v-if="item.type === 'page'"
                :value="item.value"
                :is-active="item.value === currentPage"
              >
                {{ item.value }}
              </PaginationItem>
              <PaginationEllipsis v-else :index="index" />
            </template>
            <PaginationNext />
          </PaginationContent>
        </Pagination>
      </section>

      <div v-else-if="!notificationsStore.loading && hasLoaded" class="py-12 text-center" data-testid="profile-notifications-empty">
        <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Bell class="size-8 text-muted-foreground" />
        </div>
        <p class="text-muted-foreground">
          {{ filter === 'unread' ? t('profile.notifications.empty.unread') : t('profile.notifications.empty.all') }}
        </p>
        <p class="mt-1 text-sm text-muted-foreground">
          {{ t('profile.notifications.empty.hint') }}
        </p>
      </div>
      <div v-else class="py-12 text-center text-sm text-muted-foreground" data-testid="profile-notifications-loading">
        Loading...
      </div>
    </div>
  </main>
</template>
