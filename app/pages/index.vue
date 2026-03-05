<script setup lang="ts">
interface MeResponse {
  user: {
    id: string;
    email: string;
    name: string;
    roles: string[];
  };
  wallet: {
    balanceBerries: number;
    holdBerries: number;
  };
}

const core = useNuxtApp().$core;
core.log();

const me = ref<MeResponse | null>(null);
const authError = ref<string | null>(null);

const amount = ref(10000);
const topupState = ref<string>('idle');

async function refreshMe() {
  try {
    me.value = await $fetch<MeResponse>('/api/v1/me');
    authError.value = null;
  } catch {
    me.value = null;
    authError.value = 'Not authenticated';
  }
}

async function mockTopup() {
  if (!me.value) {
    return;
  }

  topupState.value = 'creating';

  const idempotencyKey = `idem_${Date.now()}`;
  const topup = await $fetch<{ topup: { id: string } }>('/api/v1/wallet/topups', {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
    body: {
      amountMoneyMinor: amount.value,
      currency: 'RUB',
    },
  });

  topupState.value = 'confirming';

  await $fetch(`/api/v1/wallet/topups/${topup.topup.id}/confirm`, {
    method: 'POST',
    headers: {
      'Idempotency-Key': `${idempotencyKey}_confirm`,
    },
  });

  topupState.value = 'done';
  await refreshMe();
}

await refreshMe();
</script>

<template>
  <main class="mx-auto max-w-2xl p-6 space-y-6">
    <h1 class="text-3xl font-semibold">SpinBerry MVP M1</h1>

    <section class="rounded-lg border p-4 space-y-3">
      <h2 class="text-xl font-medium">Auth</h2>
      <div class="flex gap-3">
        <a
          data-testid="auth-login-google"
          href="/api/v1/auth/mock-login?provider=google"
          class="rounded border px-3 py-2"
        >
          Login with Google
        </a>
        <a
          data-testid="auth-login-github"
          href="/api/v1/auth/mock-login?provider=github"
          class="rounded border px-3 py-2"
        >
          Login with GitHub
        </a>
      </div>
      <p v-if="authError" class="text-sm text-red-600">{{ authError }}</p>
    </section>

    <section v-if="me" class="rounded-lg border p-4 space-y-3">
      <h2 class="text-xl font-medium">Profile</h2>
      <p data-testid="profile-user-id" class="text-sm">User: {{ me.user.id }}</p>
      <p class="text-sm">Roles: {{ me.user.roles.join(', ') }}</p>

      <div data-testid="profile-wallet-balance" class="rounded bg-neutral-100 p-3">
        Balance:
        <span data-testid="profile-wallet-balance-value">{{ me.wallet.balanceBerries }}</span>
        berries
      </div>

      <div class="flex items-center gap-2">
        <input
          v-model.number="amount"
          type="number"
          min="1"
          class="w-40 rounded border px-2 py-1"
        >
        <button data-testid="wallet-topup" class="rounded border px-3 py-2" @click="mockTopup">
          Mock topup
        </button>
      </div>

      <p data-testid="wallet-topup-state" class="text-sm">Topup state: {{ topupState }}</p>
      <div class="flex gap-2">
        <a href="/spin/compose" class="rounded border px-3 py-2">Go to compose</a>
        <a href="/profile/history" class="rounded border px-3 py-2">Go to history</a>
      </div>
    </section>

    <section v-else class="rounded-lg border p-4">
      <p>Sign in to view wallet and M1 APIs.</p>
    </section>
  </main>
</template>
