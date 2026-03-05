<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';

defineProps<{
  user: {
    id: string;
    roles: string[];
  };
  wallet: {
    balanceBerries: number;
  };
  amount: number;
  topupState: string;
}>();

const emit = defineEmits<{
  topup: [];
  'update:amount': [value: number];
}>();
</script>

<template>
  <section class="space-y-3">
    <h2 class="text-lg font-semibold">Профиль</h2>
    <p data-testid="profile-user-id" class="text-sm text-neutral-600">User: {{ user.id }}</p>
    <div class="flex flex-wrap gap-2">
      <Badge v-for="role in user.roles" :key="role" variant="secondary">{{ role }}</Badge>
    </div>

    <div data-testid="profile-wallet-balance" class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
      Balance:
      <span data-testid="profile-wallet-balance-value" class="font-semibold">{{ wallet.balanceBerries }}</span>
      berries
    </div>

    <div class="flex items-center gap-2">
      <Input
        type="number"
        min="1"
        class="w-40"
        :value="amount"
        @input="emit('update:amount', Number(($event.target as HTMLInputElement).value))"
      />
      <Button data-testid="wallet-topup" @click="emit('topup')">
        Mock topup
      </Button>
    </div>

    <p data-testid="wallet-topup-state" class="text-sm text-neutral-600">Topup state: {{ topupState }}</p>

    <div class="flex flex-wrap gap-2">
      <Button as-child variant="outline" size="sm"><a href="/spin/compose">Go to compose</a></Button>
      <Button as-child variant="outline" size="sm"><a href="/profile/history">Go to history</a></Button>
      <Button as-child variant="outline" size="sm"><a href="/issuer/gifts">Issue gifts</a></Button>
      <Button as-child variant="outline" size="sm"><a href="/gifts/redeem">Redeem gift</a></Button>
    </div>
  </section>
</template>
