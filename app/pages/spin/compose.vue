<script setup lang="ts">
import { watch } from 'vue'
import { Cherry, ArrowLeft } from 'lucide-vue-next'
import { Button } from '~/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import SpinControls from '~~/app/features/spin/ui/SpinControls.vue'
import SpinProductsList from '~~/app/features/spin/ui/SpinProductsList.vue'

const core = useCore()
const spinStore = core.stores.spinComposer()
const abStore = core.stores.abFlags()
const isOnline = useOnline()
const { t } = useI18n()
const { pushToast } = useAppToast()

definePageMeta({
  middleware: ['auth'],
})

const lastAction = ref<'quote' | 'spin' | null>(null)

function handleAdd(productId: string) {
  spinStore.addToSpin(productId)
}

function handleRemove(productId: string) {
  spinStore.removeFromSpin(productId)
}

function handleExclude(productId: string) {
  spinStore.excludeItem(productId)
}

function handleInclude(productId: string) {
  spinStore.includeItem(productId)
}

async function handleQuote() {
  if (!isOnline.value) {
    return
  }
  lastAction.value = 'quote'
  await spinStore.fetchQuote()
}

async function handleSpin() {
  if (!isOnline.value) {
    return
  }
  lastAction.value = 'spin'
  await spinStore.submitSpin()
}

async function retryQuote() {
  await handleQuote()
}

async function retrySpin() {
  if (spinStore.quote) {
    await handleSpin()
    return
  }
  await handleQuote()
}

watch(
  () => spinStore.errorText,
  (value) => {
    if (!value) {
      return
    }
    pushToast({
      title: t('toast.requestFailed'),
      description: value,
      variant: 'destructive',
    })
  },
)

watch(
  isOnline,
  (online, prev) => {
    if (prev === undefined || online === prev) {
      return
    }

    if (online) {
      pushToast({ title: t('toast.online') })
      if (lastAction.value === 'quote') {
        void retryQuote()
      }
    } else {
      pushToast({
        title: t('toast.offline'),
        description: t('toast.offlineDesc'),
        variant: 'destructive',
      })
    }
  },
  { immediate: true },
)

await callOnce('spin-compose-bootstrap', async () => {
  await Promise.all([
    abStore.load(['spin_button_variant', 'spin_animation_variant']),
    spinStore.loadProducts(),
  ])
})
</script>

<template>
  <main class="min-h-screen pb-12">
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button as-child variant="ghost" size="icon" class="h-8 w-8">
            <NuxtLink to="/">
              <ArrowLeft class="size-4" />
            </NuxtLink>
          </Button>
          <div>
            <h1 class="text-lg font-semibold">{{ t('seo.route.spin') }}</h1>
            <p class="text-xs text-muted-foreground">{{ t('seo.defaultDescription') }}</p>
          </div>
        </div>
        <div class="berry-badge">
          <Cherry class="size-4" />
          <span>{{ t('spin.equalOdds') }}</span>
        </div>
      </div>
    </div>

    <div class="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <Alert v-if="!isOnline" variant="destructive" class="mb-4 border-warning/50 bg-warning/10 text-foreground">
        <AlertTitle>{{ t('spin.offlineTitle') }}</AlertTitle>
        <AlertDescription>{{ t('spin.offlineDescription') }}</AlertDescription>
      </Alert>

      <div class="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div class="space-y-6">
          <SpinProductsList
            :products="spinStore.products"
            :selected-ids="spinStore.selectedIds"
            :excluded-ids="spinStore.excludedIds"
            :max-items="20"
            :loading="spinStore.loading"
            @add="handleAdd"
            @remove="handleRemove"
            @exclude="handleExclude"
            @include="handleInclude"
          />
        </div>

        <div>
          <SpinControls
            :selected-count="spinStore.selectedCount"
            :excluded-count="spinStore.excludedIds.length"
            :promo-code="spinStore.promoCode"
            :gift-code="spinStore.giftCode"
            :spinning="spinStore.spinning"
            :loading="spinStore.loading"
            :quote-loading="spinStore.quoteLoading"
            :offline="!isOnline"
            :error-text="spinStore.errorText"
            :quote="spinStore.quote"
            :spin-result="spinStore.spinResult"
            :cta-variant="abStore.getStringFlag('spin_button_variant', 'primary') as 'primary' | 'secondary'"
            :animation-variant="abStore.getStringFlag('spin_animation_variant', 'wheel') as 'wheel' | 'cards'"
            @quote="handleQuote"
            @spin="handleSpin"
            @retry-quote="retryQuote"
            @retry-spin="retrySpin"
            @update:promo-code="spinStore.promoCode = $event"
            @update:gift-code="spinStore.giftCode = $event"
          />
        </div>
      </div>
    </div>
  </main>
</template>
