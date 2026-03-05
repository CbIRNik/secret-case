<script setup lang="ts">
import { useSessionStore } from '~~/core/stores';

const core = useNuxtApp().$core;
core.log();

const sessionStore = useSessionStore();

const amount = ref(10000);

async function mockTopup() {
  if (!sessionStore.wallet) {
    return;
  }
  await sessionStore.mockTopup(amount.value);
}

await sessionStore.refreshMe();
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
        <a
          data-testid="auth-login-seller"
          href="/api/v1/auth/mock-login?provider=google&role=SELLER"
          class="rounded border px-3 py-2"
        >
          Login as Seller
        </a>
      </div>
      <p v-if="sessionStore.authError" class="text-sm text-red-600">{{ sessionStore.authError }}</p>
    </section>

    <section v-if="sessionStore.user && sessionStore.wallet" class="rounded-lg border p-4 space-y-3">
      <h2 class="text-xl font-medium">Profile</h2>
      <p data-testid="profile-user-id" class="text-sm">User: {{ sessionStore.user.id }}</p>
      <p class="text-sm">Roles: {{ sessionStore.user.roles.join(', ') }}</p>

      <div data-testid="profile-wallet-balance" class="rounded bg-neutral-100 p-3">
        Balance:
        <span data-testid="profile-wallet-balance-value">{{ sessionStore.wallet.balanceBerries }}</span>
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

      <p data-testid="wallet-topup-state" class="text-sm">Topup state: {{ sessionStore.topupState }}</p>
      <div class="flex gap-2">
        <a href="/spin/compose" class="rounded border px-3 py-2">Go to compose</a>
        <a href="/profile/history" class="rounded border px-3 py-2">Go to history</a>
        <a href="/issuer/gifts" class="rounded border px-3 py-2">Issue gifts</a>
        <a href="/gifts/redeem" class="rounded border px-3 py-2">Redeem gift</a>
      </div>
    </section>

    <section v-else class="rounded-lg border p-4">
      <p>Sign in to view wallet and M1 APIs.</p>
    </section>
  </main>
</template>
