<script setup lang="ts">
import ProfilePanel from '~~/app/features/session/ui/ProfilePanel.vue';

const core = useCore();
const sessionStore = core.stores.session();
const amount = ref(10000);

definePageMeta({
  middleware: ['auth'],
});

async function mockTopup() {
  if (!sessionStore.wallet) {
    await sessionStore.ensureSessionLoaded(true);
  }

  if (!sessionStore.wallet) {
    return;
  }

  await sessionStore.mockTopup(amount.value);
}

await callOnce('profile-session-bootstrap', async () => {
  await sessionStore.ensureSessionLoaded(true);
});
</script>

<template>
  <main class="mx-auto w-full max-w-2xl px-4 py-8">
    <div class="h-fit rounded-xl border border-border/70 bg-card p-6 text-card-foreground shadow-sm">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">Профиль пользователя</h1>
        <p class="text-muted-foreground">Управление кошельком и данными</p>
      </div>

      <template v-if="sessionStore.user && sessionStore.wallet">
        <ProfilePanel
          :user="sessionStore.user"
          :wallet="sessionStore.wallet"
          :amount="amount"
          :topup-state="sessionStore.topupState"
          @topup="mockTopup"
          @update:amount="amount = $event"
        />
      </template>
      <div v-else class="text-center py-10 text-muted-foreground">
        Вы не авторизованы.
      </div>
    </div>
  </main>
</template>