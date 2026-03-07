<script setup lang="ts">
import { computed } from 'vue'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '~/components/ui/card'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Separator } from '~/components/ui/separator'
import { Skeleton } from '~/components/ui/skeleton'
import { AlertCircle, Cherry, Gift, Loader2, PartyPopper, Receipt, Sparkles, Tag, Ticket, WifiOff } from 'lucide-vue-next'

const props = defineProps<{
  selectedCount: number
  excludedCount?: number
  promoCode: string
  giftCode: string
  spinning: boolean
  errorText: string | null
  quoteLoading?: boolean
  loading?: boolean
  offline?: boolean
  animationVariant?: 'wheel' | 'cards'
  quote: {
    oddsN: number
    discountBerries: number
    appliedPromoCode: string | null
    appliedGiftCode: string | null
    finalPriceBerries: number
    basePriceBerries?: number
    commissionBerries?: number
  } | null
  spinResult: {
    itemTitle: string
    oddsN: number
  } | null
  ctaVariant?: 'primary' | 'secondary'
}>()

const emit = defineEmits<{
  quote: []
  spin: []
  'update:promo-code': [value: string]
  'update:gift-code': [value: string]
  'update:promoCode': [value: string]
  'update:giftCode': [value: string]
  'retry-quote': []
  'retry-spin': []
}>()

const { t } = useI18n()

const activeCount = computed(() => props.selectedCount - (props.excludedCount ?? 0))
const canQuote = computed(() => activeCount.value > 0 && !props.spinning && !props.quoteLoading && !props.offline)
const canSpin = computed(() => props.quote && activeCount.value > 0 && !props.spinning && !props.quoteLoading && !props.offline)

function onPromoInput(value: string) {
  emit('update:promo-code', value)
  emit('update:promoCode', value)
}

function onGiftInput(value: string) {
  emit('update:gift-code', value)
  emit('update:giftCode', value)
}
</script>

<template>
  <Card class="surface-panel-elevated sticky top-20" aria-live="polite">
    <CardHeader class="pb-4">
      <div class="flex items-center justify-between">
        <CardTitle class="flex items-center gap-2">
          <Receipt class="size-5 text-primary" />
          {{ t('spin.summary') }}
        </CardTitle>
        <Badge variant="secondary" class="gap-1">
          <Sparkles class="size-3" />
          {{ t('spin.equalOdds') }}
        </Badge>
      </div>
    </CardHeader>

    <CardContent class="space-y-5">
      <div class="grid grid-cols-2 gap-3">
        <div class="stat-card">
          <span data-testid="selected-count" class="stat-value text-primary">{{ selectedCount }}</span>
          <span class="stat-label">{{ t('spin.selected') }}</span>
        </div>
        <div class="stat-card">
          <span class="stat-value text-success">{{ activeCount }}</span>
          <span class="stat-label">{{ t('spin.activeItems') }}</span>
        </div>
      </div>

      <Alert v-if="offline" variant="destructive" class="border-warning/50 bg-warning/10 text-foreground">
        <WifiOff class="size-4" />
        <AlertTitle>{{ t('spin.offlineTitle') }}</AlertTitle>
        <AlertDescription>{{ t('spin.offlineDescription') }}</AlertDescription>
      </Alert>

      <template v-if="loading">
        <div class="space-y-3">
          <Skeleton class="h-10 w-full" />
          <Skeleton class="h-10 w-full" />
          <Skeleton class="h-10 w-full" />
        </div>
      </template>

      <template v-else>
        <div class="space-y-3">
          <div class="space-y-2">
            <Label for="promo-code" class="flex items-center gap-1.5 text-sm">
              <Tag class="size-3.5" />
              {{ t('spin.promoCode') }}
            </Label>
            <Input
              id="promo-code"
              data-testid="promo-code-input"
              type="text"
              :placeholder="t('spin.promoPlaceholder')"
              :value="promoCode"
              :disabled="spinning || quoteLoading"
              @input="onPromoInput(($event.target as HTMLInputElement).value)"
            />
          </div>

          <div class="space-y-2">
            <Label for="gift-code" class="flex items-center gap-1.5 text-sm">
              <Ticket class="size-3.5" />
              {{ t('spin.giftCode') }}
            </Label>
            <Input
              id="gift-code"
              data-testid="gift-code-input"
              type="text"
              :placeholder="t('spin.giftPlaceholder')"
              :value="giftCode"
              :disabled="spinning || quoteLoading"
              @input="onGiftInput(($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <Button
          type="button"
          data-testid="spin-quote-button"
          variant="outline"
          class="w-full"
          :disabled="!canQuote"
          @click="emit('quote')"
        >
          <Loader2 v-if="quoteLoading" class="mr-2 size-4 animate-spin" />
          <Receipt v-else class="mr-2 size-4" />
          {{ t('spin.calculatePrice') }}
        </Button>

        <div v-if="quote" class="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
          <div class="flex items-center justify-between text-sm">
            <span class="text-muted-foreground">{{ t('spin.probability') }}</span>
            <span data-testid="spin-quote-odds" class="font-semibold">1 / {{ quote.oddsN }}</span>
          </div>

          <Separator />

          <div v-if="quote.basePriceBerries" class="flex items-center justify-between text-sm">
            <span class="text-muted-foreground">{{ t('spin.avgPrice') }}</span>
            <span class="tabular-nums">{{ quote.basePriceBerries - (quote.commissionBerries ?? 0) }}</span>
          </div>

          <div v-if="quote.commissionBerries" class="flex items-center justify-between text-sm">
            <span class="text-muted-foreground">{{ t('spin.commission') }}</span>
            <span class="tabular-nums">+{{ quote.commissionBerries }}</span>
          </div>

          <div v-if="quote.discountBerries > 0" class="flex items-center justify-between text-sm">
            <span class="flex items-center gap-1 text-success">
              <Gift class="size-3.5" />
              {{ t('spin.discount') }}
            </span>
            <span data-testid="spin-quote-discount" class="tabular-nums text-success">-{{ quote.discountBerries }}</span>
          </div>

          <div v-if="quote.appliedPromoCode" class="flex items-center gap-2 text-xs">
            <Badge variant="secondary" class="gap-1">
              <Tag class="size-3" />
              {{ quote.appliedPromoCode }}
            </Badge>
          </div>

          <div v-if="quote.appliedGiftCode" class="flex items-center gap-2 text-xs">
            <Badge variant="secondary" class="gap-1">
              <Ticket class="size-3" />
              {{ quote.appliedGiftCode }}
            </Badge>
          </div>

          <Separator />

          <div class="flex items-center justify-between">
            <span class="font-medium">{{ t('spin.total') }}</span>
            <span data-testid="spin-quote-final-price" class="flex items-center gap-1.5 text-lg font-bold">
              <Cherry class="size-4 text-primary" />
              {{ quote.finalPriceBerries }}
            </span>
          </div>
        </div>
      </template>

      <Alert v-if="errorText" variant="destructive">
        <AlertCircle class="size-4" />
        <AlertTitle>{{ t('spin.errorTitle') }}</AlertTitle>
        <AlertDescription>{{ errorText }}</AlertDescription>
        <div class="mt-2 flex gap-2">
          <Button size="sm" variant="outline" @click="emit('retry-quote')">{{ t('spin.retryQuote') }}</Button>
          <Button size="sm" variant="outline" @click="emit('retry-spin')">{{ t('spin.retrySpin') }}</Button>
        </div>
      </Alert>

      <Alert v-else-if="selectedCount === 0" class="border-border/60 bg-muted/30">
        <AlertCircle class="size-4" />
        <AlertTitle>{{ t('spin.emptyTitle') }}</AlertTitle>
        <AlertDescription>{{ t('spin.emptyDescription') }}</AlertDescription>
      </Alert>

      <Button
        type="button"
        data-testid="spin-submit-button"
        size="lg"
        :variant="ctaVariant === 'secondary' ? 'secondary' : 'default'"
        class="w-full gap-2 shadow-lg"
        :class="{ 'animate-pulse-berry': canSpin && !spinning }"
        :disabled="!canSpin"
        @click="emit('spin')"
      >
        <Loader2 v-if="spinning" class="size-5 animate-spin" />
        <Sparkles v-else class="size-5" />
        {{ spinning ? t('spin.spinning') : t('spin.spinNow') }}
      </Button>

      <div v-if="spinning" data-testid="spin-animation" class="flex flex-col items-center gap-3 py-6" role="status" aria-live="polite">
        <div v-if="animationVariant === 'cards'" class="spin-cards-animation" aria-hidden="true">
          <div class="spin-card-face" />
          <div class="spin-card-face spin-card-face-delay" />
          <div class="spin-card-face spin-card-face-delay-2" />
        </div>
        <div v-else class="relative">
          <div class="h-16 w-16 rounded-full border-4 border-primary border-t-transparent motion-safe:animate-spin" aria-hidden="true" />
          <Cherry class="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-primary" aria-hidden="true" />
        </div>
        <p class="text-sm text-muted-foreground">{{ t('spin.findingPrize') }}</p>
      </div>

      <div
        v-if="spinResult"
        class="relative overflow-hidden rounded-xl border-2 border-success bg-success/10 p-5 text-center"
      >
        <div class="absolute inset-0 bg-gradient-to-br from-success/5 to-transparent" />
        <div class="relative space-y-3">
          <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success text-success-foreground">
            <PartyPopper class="size-6" />
          </div>
          <div>
            <p class="text-sm text-muted-foreground">{{ t('spin.resultTitle') }}</p>
            <p data-testid="spin-result-item" class="mt-1 text-lg font-bold">{{ spinResult.itemTitle }}</p>
          </div>
          <Badge data-testid="spin-result-odds" variant="secondary" class="mx-auto">
            {{ t('spin.odds') }}: 1 / {{ spinResult.oddsN }}
          </Badge>
        </div>
      </div>
    </CardContent>

    <CardFooter class="text-xs text-muted-foreground">
      <p>{{ t('spin.recorded') }}</p>
    </CardFooter>
  </Card>
</template>
