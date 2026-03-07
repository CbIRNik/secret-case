<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Separator } from '~/components/ui/separator';
import { Cherry, CreditCard, Gift, History, Loader2, Plus, Sparkles, User, Wallet } from 'lucide-vue-next';

defineProps<{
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

const roleColors: Record<string, string> = {
  BUYER: 'bg-blue-500/10 text-blue-600',
  SELLER: 'bg-emerald-500/10 text-emerald-600',
  MODERATOR: 'bg-amber-500/10 text-amber-600',
  ADMIN: 'bg-red-500/10 text-red-600',
};

const stateLabels: Record<string, string> = {
  idle: 'Idle',
  creating: 'Creating payment',
  awaiting_redirect: 'Waiting for redirect',
  redirecting: 'Redirecting to provider',
  confirming: 'Confirming payment',
  processing: 'Payment processing',
  done: 'Top up completed',
  failed: 'Payment failed',
  canceled: 'Payment canceled',
};

const busyStates = new Set(['creating', 'awaiting_redirect', 'redirecting', 'confirming', 'processing']);
</script>

<template>
  <section class="space-y-6">
    <!-- User Info -->
    <div class="flex items-start gap-4">
      <div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <User class="size-6" />
      </div>
      <div class="min-w-0 flex-1 space-y-1">
        <p class="font-semibold">{{ user.name || 'User' }}</p>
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
      <span class="font-medium">User ID:</span>
      <code data-testid="profile-user-id" class="ml-1.5 rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{{ user.id }}</code>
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
            <p class="text-sm text-muted-foreground">Berry Balance</p>
            <div class="flex items-baseline gap-2">
              <span data-testid="profile-wallet-balance-value" class="text-2xl font-bold tabular-nums">
                {{ wallet.balanceBerries.toLocaleString() }}
              </span>
              <Cherry class="size-5 text-primary" />
            </div>
          </div>
        </div>
      </div>

      <div v-if="wallet.holdBerries && wallet.holdBerries > 0" class="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        <span>On hold:</span>
        <span class="font-medium tabular-nums">{{ wallet.holdBerries }}</span>
      </div>
    </div>

    <!-- Top Up -->
    <div class="space-y-3">
      <div class="flex items-center gap-2">
        <CreditCard class="size-4 text-muted-foreground" />
        <Label class="text-sm font-medium">Top Up Wallet</Label>
        <Badge variant="outline" class="text-xs">Test Mode</Badge>
      </div>
      
      <div class="flex items-center gap-2">
        <div class="relative flex-1">
          <Input
            type="number"
            min="1000"
            step="1000"
            class="pr-12"
            placeholder="Amount"
            :value="amount"
            @input="emit('update:amount', Number(($event.target as HTMLInputElement).value))"
          />
          <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">RUB</span>
        </div>
        <Button 
          data-testid="wallet-topup" 
          class="gap-2"
          :disabled="busyStates.has(topupState)"
          @click="emit('topup')"
        >
          <Loader2 v-if="busyStates.has(topupState)" class="size-4 animate-spin" />
          <Plus v-else class="size-4" />
          Top Up
        </Button>
      </div>
      
      <p v-if="topupState" data-testid="wallet-topup-state" class="text-xs text-muted-foreground">
        Status: {{ stateLabels[topupState] || topupState }}
        <span v-if="topupProvider" class="ml-2">· Provider: {{ topupProvider }}</span>
      </p>
      <p v-if="topupError" class="text-xs text-destructive">Error: {{ topupError }}</p>
    </div>

    <Separator />

    <!-- Quick Actions -->
    <div class="space-y-3">
      <p class="text-sm font-medium">Quick Actions</p>
      <div class="grid grid-cols-2 gap-2">
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/spin/compose">
            <Sparkles class="size-5 text-primary" />
            <span class="text-xs">Spin Case</span>
          </NuxtLink>
        </Button>
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/profile/history">
            <History class="size-5 text-muted-foreground" />
            <span class="text-xs">History</span>
          </NuxtLink>
        </Button>
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/issuer/gifts">
            <Gift class="size-5 text-muted-foreground" />
            <span class="text-xs">Issue Gifts</span>
          </NuxtLink>
        </Button>
        <Button as-child variant="outline" class="h-auto flex-col gap-1.5 py-3">
          <NuxtLink to="/gifts/redeem">
            <Cherry class="size-5 text-muted-foreground" />
            <span class="text-xs">Redeem Code</span>
          </NuxtLink>
        </Button>
      </div>
    </div>
  </section>
</template>
