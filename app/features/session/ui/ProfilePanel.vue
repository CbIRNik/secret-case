<script setup lang="ts">
import { nextTick, watch, computed } from 'vue';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Label } from '~/components/ui/label';
import { Separator } from '~/components/ui/separator';
import { Bell, Cherry, CreditCard, History, Loader2, Plus, Sparkles, User, Wallet } from 'lucide-vue-next';
import { CurrencyDisplay, useCurrencyInput } from 'vue-currency-input';

const props = defineProps<{
  user: {
    id: string;
    name?: string;
    email?: string;
    image?: string;
    roles: string[];
  };
  wallet: {
    balanceBerries: number;
    holdBerries?: number;
  };
  amount: number;
  topupState: string;
  topupProvider?: string | null;
  topupError?: string | null;
}>();

const emit = defineEmits<{
  topup: [];
  'update:amount': [value: number];
}>();
const { t, te } = useI18n();
const runtimeConfig = useRuntimeConfig();
const { formatBerries } = usePriceDisplay();

const roleColors: Record<string, string> = {
  BUYER: 'bg-blue-500/10 text-blue-600',
  SELLER: 'bg-emerald-500/10 text-emerald-600',
  MODERATOR: 'bg-amber-500/10 text-amber-600',
  ADMIN: 'bg-red-500/10 text-red-600',
};

const busyStates = new Set(['creating', 'awaiting_redirect', 'redirecting', 'confirming', 'processing']);
const minTopupAmount = 1000;
const amountInputId = 'topup-amount';
const amountHintId = 'topup-amount-hint';

const {
  inputRef: amountInputRef,
  numberValue: amountNumberValue,
  setValue: setAmountValue,
} = useCurrencyInput(
  {
    currency: 'RUB',
    currencyDisplay: CurrencyDisplay.hidden,
    precision: 0,
    locale: 'ru-RU',
    valueRange: {
      min: 0,
      max: 1_000_000_000,
    },
  },
  false,
);

const isAmountValid = computed(() => Number.isFinite(props.amount) && props.amount >= minTopupAmount);
const hasAmountInput = computed(() => Number.isFinite(props.amount) && props.amount > 0);
const walletBerriesRate = computed(() => {
  const parsedRate = Number(runtimeConfig.public.walletBerriesRate);
  return Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 10;
});

watch(
  () => props.amount,
  (value) => {
    const normalized = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
    setAmountValue(normalized);
    if (normalized === 0) {
      void nextTick(() => {
        if (amountInputRef.value) {
          amountInputRef.value.value = '';
        }
      });
    }
  },
  { immediate: true },
);

watch(amountNumberValue, (value) => {
  const normalized = value == null ? 0 : Math.max(0, Math.round(value));
  emit('update:amount', normalized);
});

function handleAmountInput(event: Event) {
  const target = event.target as HTMLInputElement;
  const digits = target.value.replace(/\D/g, '');
  const normalized = digits.length === 0 ? 0 : Math.max(0, Math.round(Number.parseInt(digits, 10)));
  emit('update:amount', normalized);
}

function getTopupStateLabel(state: string) {
  const key = `profile.panel.topup.states.${state}`;
  return te(key) ? t(key) : state;
}

function formatWalletBalance(value: number) {
  return formatBerries(value, 2, 0);
}
</script>

<template>
  <section class="space-y-6">
    <!-- User Info -->
    <div class="flex items-start gap-4">
      <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <User class="size-6" />
      </div>
      <div class="min-w-0 flex-1 space-y-1">
        <p class="font-semibold">{{ user.name || t('header.userFallback') }}</p>
        <p v-if="user.email" class="truncate text-sm text-muted-foreground">{{ user.email }}</p>
        <div class="flex flex-wrap gap-1.5 pt-1">
          <Badge 
            v-for="role in user.roles" 
            :key="role" 
            variant="secondary"
            :class="roleColors[role] || ''"
          >
            {{ role }}
          </Badge>
        </div>
      </div>
    </div>

    <div class="text-xs text-muted-foreground">
      <span class="font-medium">{{ t('profile.panel.userIdLabel') }}</span>
      <code data-testid="profile-user-id" class="ml-1.5 break-all rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{{ user.id }}</code>
    </div>

    <Separator />

    <!-- Wallet Balance -->
    <div data-testid="profile-wallet-balance" class="surface-panel p-5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Wallet class="size-5 text-primary" />
          </div>
          <div>
            <p class="text-sm text-muted-foreground">{{ t('profile.panel.balanceLabel') }}</p>
            <div class="flex items-baseline gap-2">
              <span data-testid="profile-wallet-balance-value" class="text-2xl font-bold tabular-nums">
                {{ formatWalletBalance(wallet.balanceBerries) }}
              </span>
              <Cherry class="size-5 text-primary" />
            </div>
          </div>
        </div>
      </div>

      <div v-if="wallet.holdBerries && wallet.holdBerries > 0" class="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        <span>{{ t('profile.panel.onHoldLabel') }}</span>
        <span class="font-medium tabular-nums">{{ formatWalletBalance(wallet.holdBerries) }}</span>
      </div>
    </div>

    <!-- Top Up -->
    <div class="space-y-3">
      <div class="flex items-center gap-2">
        <CreditCard class="size-4 text-muted-foreground" />
        <Label class="text-sm font-medium">{{ t('profile.panel.topup.title') }}</Label>
        <Badge variant="outline" class="text-xs">{{ t('profile.panel.topup.testMode') }}</Badge>
      </div>
      
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div class="relative w-full flex-1">
          <input
            :id="amountInputId"
            ref="amountInputRef"
            data-testid="topup-amount-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 pr-12 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] md:text-sm"
            :placeholder="t('profile.panel.topup.amountPlaceholder')"
            :aria-describedby="amountHintId"
            @input="handleAmountInput"
            @change="handleAmountInput"
          />
          <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{{ t('common.currencyRub') }}</span>
        </div>
        <Button
          data-testid="wallet-topup" 
          class="w-full gap-2 sm:w-auto"
          :disabled="busyStates.has(topupState) || !hasAmountInput || !isAmountValid"
          @click="emit('topup')"
        >
          <Loader2 v-if="busyStates.has(topupState)" class="size-4 animate-spin" />
          <Plus v-else class="size-4" />
          {{ t('profile.panel.topup.submit') }}
        </Button>
      </div>
      <p :id="amountHintId" class="text-xs text-muted-foreground">
        {{ t('profile.panel.topup.minAmountHint', { amount: minTopupAmount.toLocaleString() }) }}
      </p>
      <p class="text-xs text-muted-foreground">
        {{ t('profile.panel.topup.rateHint', { rate: walletBerriesRate }) }}
      </p>
      
      <p v-if="topupState" data-testid="wallet-topup-state" class="text-xs text-muted-foreground">
        {{ t('profile.panel.topup.statusLabel') }}: {{ getTopupStateLabel(topupState) }}
        <span v-if="topupProvider" class="ml-2">· {{ t('profile.panel.topup.providerLabel') }}: {{ topupProvider }}</span>
      </p>
      <p v-if="topupError" class="text-xs text-destructive">
        {{ t('profile.panel.topup.errorLabel') }}: {{ te(topupError) ? t(topupError) : topupError }}
      </p>
    </div>

    <Separator />

    <!-- Quick Actions -->
    <div class="space-y-3">
      <p class="text-sm font-medium">{{ t('profile.panel.quickActions.title') }}</p>
      <div class="grid gap-2 sm:grid-cols-2">
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/spin/compose">
            <Sparkles class="size-5 text-primary" />
            <span class="text-xs">{{ t('profile.panel.quickActions.spinCase') }}</span>
          </NuxtLink>
        </Button>
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/profile/history">
            <History class="size-5 text-muted-foreground" />
            <span class="text-xs">{{ t('profile.panel.quickActions.history') }}</span>
          </NuxtLink>
        </Button>
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/profile/notifications">
            <Bell class="size-5 text-muted-foreground" />
            <span class="text-xs">{{ t('profile.panel.quickActions.notifications') }}</span>
          </NuxtLink>
        </Button>
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/gifts/redeem">
            <Cherry class="size-5 text-muted-foreground" />
            <span class="text-xs">{{ t('profile.panel.quickActions.redeemCode') }}</span>
          </NuxtLink>
        </Button>
      </div>
    </div>
  </section>
</template>
