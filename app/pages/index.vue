<script setup lang="ts">
import { useSessionStore } from '~~/core/stores';
import AuthButtons from '~~/app/features/session/ui/AuthButtons.vue';
import ProfilePanel from '~~/app/features/session/ui/ProfilePanel.vue';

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

    <AuthButtons :auth-error="sessionStore.authError" />

    <ProfilePanel
      v-if="sessionStore.user && sessionStore.wallet"
      :user="sessionStore.user"
      :wallet="sessionStore.wallet"
      :amount="amount"
      :topup-state="sessionStore.topupState"
      @topup="mockTopup"
      @update:amount="amount = $event"
    />

    <section v-else class="rounded-lg border p-4">
      <p>Sign in to view wallet and M1 APIs.</p>
    </section>
  </main>
</template>
