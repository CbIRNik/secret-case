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
  <section class="space-y-6">
    <div class="space-y-3">
      <div class="flex flex-col gap-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">ID Пользователя</p>
        <p data-testid="profile-user-id" class="font-mono text-sm">{{ user.id }}</p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <Badge v-for="role in user.roles" :key="role" variant="secondary" class="text-[10px]">
          {{ role }}
        </Badge>
      </div>
    </div>

    <div data-testid="profile-wallet-balance" class="rounded-xl border bg-muted/30 p-4">
      <p class="text-xs text-muted-foreground mb-1">Баланс кошелька</p>
      <div class="flex items-baseline gap-1.5">
        <span data-testid="profile-wallet-balance-value" class="text-2xl font-bold tracking-tight">{{ wallet.balanceBerries }}</span>
        <span class="text-sm font-medium text-muted-foreground">ягодок</span>
      </div>
    </div>

    <div class="space-y-3 pt-2 border-t border-border/50">
      <p class="text-xs font-medium text-muted-foreground">Пополнение кошелька (тестовый режим)</p>
      <div class="flex items-center gap-2">
        <Input
          type="number"
          min="1"
          class="w-32 h-9"
          :value="amount"
          @input="emit('update:amount', Number(($event.target as HTMLInputElement).value))"
        />
        <Button data-testid="wallet-topup" size="sm" @click="emit('topup')">
          Зачислить
        </Button>
      </div>
      <p v-if="topupState" data-testid="wallet-topup-state" class="text-xs text-muted-foreground">
        {{ topupState }}
      </p>
    </div>

    <div class="grid grid-cols-2 gap-2 pt-2">
      <Button as-child variant="outline" size="sm" class="w-full justify-start"><NuxtLink to="/spin/compose">Крутка</NuxtLink></Button>
      <Button as-child variant="outline" size="sm" class="w-full justify-start"><NuxtLink to="/profile/history">История</NuxtLink></Button>
      <Button as-child variant="outline" size="sm" class="w-full justify-start"><NuxtLink to="/issuer/gifts">Подарки</NuxtLink></Button>
      <Button as-child variant="outline" size="sm" class="w-full justify-start"><NuxtLink to="/gifts/redeem">Активация кода</NuxtLink></Button>
    </div>
  </section>
</template>
