<script setup lang="ts">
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
    <p class="text-sm text-neutral-600">Roles: {{ user.roles.join(', ') }}</p>

    <div data-testid="profile-wallet-balance" class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
      Balance:
      <span data-testid="profile-wallet-balance-value" class="font-semibold">{{ wallet.balanceBerries }}</span>
      berries
    </div>

    <div class="flex items-center gap-2">
      <input
        type="number"
        min="1"
        class="w-40 rounded-lg border border-neutral-300 bg-white px-2 py-1"
        :value="amount"
        @input="emit('update:amount', Number(($event.target as HTMLInputElement).value))"
      >
      <button data-testid="wallet-topup" class="rounded-lg bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-700" @click="emit('topup')">
        Mock topup
      </button>
    </div>

    <p data-testid="wallet-topup-state" class="text-sm text-neutral-600">Topup state: {{ topupState }}</p>

    <div class="flex flex-wrap gap-2">
      <a href="/spin/compose" class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm hover:bg-neutral-50">Go to compose</a>
      <a href="/profile/history" class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm hover:bg-neutral-50">Go to history</a>
      <a href="/issuer/gifts" class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm hover:bg-neutral-50">Issue gifts</a>
      <a href="/gifts/redeem" class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm hover:bg-neutral-50">Redeem gift</a>
    </div>
  </section>
</template>
