<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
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
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-2xl items-center gap-4 px-4 sm:px-6">
        <Button as-child variant="ghost" size="icon" class="h-8 w-8">
          <NuxtLink to="/">
            <ArrowLeft class="size-4" />
          </NuxtLink>
        </Button>
        <div>
          <h1 class="text-lg font-semibold">Profile</h1>
          <p class="text-xs text-muted-foreground">Manage your account and wallet</p>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <div class="surface-panel-elevated p-6">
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
        <div v-else class="py-12 text-center text-muted-foreground">
          <p>You are not signed in.</p>
        </div>
      </div>
    </div>
  </main>
</template>
