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
  <section class="rounded-lg border p-4 space-y-3">
    <h2 class="text-xl font-medium">Profile</h2>
    <p data-testid="profile-user-id" class="text-sm">User: {{ user.id }}</p>
    <p class="text-sm">Roles: {{ user.roles.join(', ') }}</p>

    <div data-testid="profile-wallet-balance" class="rounded bg-neutral-100 p-3">
      Balance:
      <span data-testid="profile-wallet-balance-value">{{ wallet.balanceBerries }}</span>
      berries
    </div>

    <div class="flex items-center gap-2">
      <input
        type="number"
        min="1"
        class="w-40 rounded border px-2 py-1"
        :value="amount"
        @input="emit('update:amount', Number(($event.target as HTMLInputElement).value))"
      >
      <button data-testid="wallet-topup" class="rounded border px-3 py-2" @click="emit('topup')">
        Mock topup
      </button>
    </div>

    <p data-testid="wallet-topup-state" class="text-sm">Topup state: {{ topupState }}</p>

    <div class="flex gap-2">
      <a href="/spin/compose" class="rounded border px-3 py-2">Go to compose</a>
      <a href="/profile/history" class="rounded border px-3 py-2">Go to history</a>
      <a href="/issuer/gifts" class="rounded border px-3 py-2">Issue gifts</a>
      <a href="/gifts/redeem" class="rounded border px-3 py-2">Redeem gift</a>
    </div>
  </section>
</template>
