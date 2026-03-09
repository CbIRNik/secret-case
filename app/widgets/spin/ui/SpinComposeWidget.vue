<script setup lang="ts">
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Progress } from '~/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { ArrowLeft, Cherry, Sparkles, TriangleAlert, HelpCircle, Gamepad2 } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import SpinControls from '~~/app/features/spin/ui/SpinControls.vue';
import SpinProductsList from '~~/app/features/spin/ui/SpinProductsList.vue';

const core = useCore();
const sessionStore = core.stores.session();
const spinStore = core.stores.spinComposer();
const abStore = core.stores.abFlags();
const { t } = useI18n();
const { formatBerries } = usePriceDisplay();
const spinErrorText = computed(() => (spinStore.errorKey ? t(spinStore.errorKey) : null));
const showSpinErrorAlert = computed(() =>
  spinStore.errorKey !== 'spin.errors.invalidPromo'
  && spinStore.errorKey !== 'spin.errors.invalidGift'
  && spinStore.errorKey !== 'spin.errors.invalidCode',
);

const selectionProgress = computed(() => Math.min(100, Math.round((spinStore.selectedCount / 20) * 100)));
const walletBalanceLabel = computed(() =>
  sessionStore.wallet ? formatBerries(sessionStore.wallet.balanceBerries, 2, 0) : '',
);
const progressColorClass = computed(() => {
  if (spinStore.selectedCount >= 20) return 'bg-destructive';
  if (spinStore.selectedCount >= 15) return 'bg-warning';
  return '';
});

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

await sessionStore.refreshMe();
await abStore.load(['spin_button_variant']);
await spinStore.loadProducts();
onMounted(() => {
  spinStore.restorePersistedState();
});
</script>

<template>
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button as-child variant="ghost" size="icon" class="h-8 w-8">
            <NuxtLink to="/">
              <ArrowLeft class="size-4" />
            </NuxtLink>
          </Button>
          <div class="flex items-center gap-3">
            <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Gamepad2 class="size-5 text-primary" />
            </div>
            <div>
              <h1 class="text-lg font-semibold">{{ t('spin.compose.title') }}</h1>
              <p class="text-xs text-muted-foreground">{{ t('spin.compose.subtitle') }}</p>
            </div>
          </div>
        </div>
        
        <!-- Wallet Balance -->
        <NuxtLink 
          v-if="sessionStore.wallet" 
          to="/profile"
          class="wallet-balance group"
        >
          <Cherry class="size-4 transition-transform group-hover:scale-110" />
          <span class="tabular-nums">{{ walletBalanceLabel }}</span>
        </NuxtLink>
      </div>
    </div>

    <div class="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <!-- Progress Card -->
      <Card class="surface-panel-elevated overflow-hidden">
        <div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <h2 class="text-lg font-semibold">Your Case</h2>
              <Badge 
                :variant="spinStore.selectedCount >= 20 ? 'destructive' : 'secondary'"
                class="tabular-nums"
              >
                {{ t('spin.compose.selectedItems', { selected: spinStore.selectedCount, max: 20 }) }}
              </Badge>
            </div>
            <p class="text-sm text-muted-foreground">
              {{ t('spin.compose.hint') }}
            </p>
          </div>
          
          <div class="flex items-center gap-4">
            <div class="w-48">
              <div class="mb-1.5 flex justify-between text-xs">
                <span class="text-muted-foreground">{{ t('spin.compose.capacity') }}</span>
                <span class="font-medium">{{ selectionProgress }}%</span>
              </div>
              <Progress :model-value="selectionProgress" :class="['h-2.5 rounded-full', progressColorClass]" />
            </div>
          </div>
        </div>
      </Card>

      <!-- Main Content Grid -->
      <div class="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <!-- Products Section -->
        <Card class="surface-panel">
          <CardHeader class="pb-4">
            <div class="flex items-center justify-between">
              <div>
                <CardTitle class="text-lg">{{ t('spin.compose.availableItemsTitle') }}</CardTitle>
                <CardDescription>{{ t('spin.compose.availableItemsDescription') }}</CardDescription>
              </div>
              <Badge variant="outline" class="tabular-nums">
                {{ t('spin.compose.itemsCount', { count: spinStore.products.length }) }}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
              <SpinProductsList 
                :products="spinStore.products" 
                :selected-items="spinStore.selectedItems"
                :excluded-selection-ids="spinStore.excludedIds"
                :loading="spinStore.loading"
              @add="spinStore.addToSpin" 
              @remove="spinStore.removeFromSpin"
              @exclude="spinStore.excludeItem"
              @include="spinStore.includeItem"
            />
          </CardContent>
        </Card>

        <!-- Controls Section -->
        <div class="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <!-- Error Alert -->
          <Alert v-if="spinErrorText && showSpinErrorAlert" variant="destructive">
            <TriangleAlert class="size-4" />
            <AlertTitle>{{ t('spin.compose.operationFailed') }}</AlertTitle>
            <AlertDescription>{{ spinErrorText }}</AlertDescription>
          </Alert>

          <!-- Info Alert -->
          <Alert v-else-if="!spinStore.quote && spinStore.selectedCount > 0" class="border-primary/20 bg-primary/5">
            <Sparkles class="size-4 text-primary" />
            <AlertTitle>{{ t('spin.compose.readyToCalculateTitle') }}</AlertTitle>
            <AlertDescription>
              {{ t('spin.compose.readyToCalculateDescription') }}
            </AlertDescription>
          </Alert>

          <!-- Spin Controls Card -->
          <SpinControls
            :selected-count="spinStore.selectedCount"
            :excluded-count="spinStore.excludedIds?.length ?? 0"
            :code="spinStore.code"
            :spinning="spinStore.spinning"
            :error-key="spinStore.errorKey"
            :error-text="spinErrorText"
            :quote="spinStore.quote"
            :spin-result="spinStore.spinResult"
            :spin-history="spinStore.spinSessionHistory"
            :cta-variant="abStore.getStringFlag('spin_button_variant', 'primary') as 'primary' | 'secondary'"
            @quote="spinStore.fetchQuote"
            @spin="spinStore.submitSpin"
            @clear-history="spinStore.clearSpinHistory"
            @update:code="spinStore.code = $event"
          />

          <!-- Help Card -->
          <Card class="surface-panel">
            <CardHeader class="pb-3">
              <CardTitle class="flex items-center gap-2 text-sm">
                <HelpCircle class="size-4" />
                {{ t('spin.compose.howItWorksTitle') }}
              </CardTitle>
            </CardHeader>
            <CardContent class="space-y-2 text-sm text-muted-foreground">
              <p><span class="font-medium text-foreground">1.</span> {{ t('spin.compose.steps.selectItems') }}</p>
              <p><span class="font-medium text-foreground">2.</span> {{ t('spin.compose.steps.enterCodes') }}</p>
              <p><span class="font-medium text-foreground">3.</span> {{ t('spin.compose.steps.calculate') }}</p>
              <p><span class="font-medium text-foreground">4.</span> {{ t('spin.compose.steps.spin') }}</p>
              <p class="pt-2 text-xs">{{ t('spin.compose.steps.note') }}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  </main>
</template>
