<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import ProfilePanel from '~~/app/features/session/ui/ProfilePanel.vue';

const core = useCore();
const sessionStore = core.stores.session();
const amount = ref(10000);
const route = useRoute();
const router = useRouter();

definePageMeta({
  middleware: ['auth'],
});

function readQueryParam(value: unknown) {
  return typeof value === 'string' ? value : undefined;
}

async function startTopup() {
  if (!sessionStore.wallet) {
    await sessionStore.ensureSessionLoaded(true);
  }

  if (!sessionStore.wallet) {
    return;
  }

  const result = await sessionStore.startTopupFlow(amount.value);
  if (result.action !== 'redirect' || !result.redirectUrl || !import.meta.client) {
    return;
  }

  const callbackUrl = new URL('/profile', window.location.origin);
  callbackUrl.searchParams.set('topupId', result.topupId);
  if (result.provider) {
    callbackUrl.searchParams.set('provider', result.provider);
  }

  const redirectUrl = new URL(result.redirectUrl, window.location.origin);
  if (!redirectUrl.searchParams.has('returnTo')) {
    redirectUrl.searchParams.set('returnTo', callbackUrl.toString());
  }

  sessionStore.markTopupRedirecting();
  await navigateTo(redirectUrl.toString(), { external: true });
}

async function processTopupReturnFromRoute() {
  const handled = await sessionStore.handleTopupReturn({
    topupId: readQueryParam(route.query.topupId),
    paymentStatus: readQueryParam(route.query.paymentStatus),
    provider: readQueryParam(route.query.provider),
  });
  if (!handled) {
    return;
  }

  const query = { ...route.query };
  delete query.topupId;
  delete query.paymentStatus;
  delete query.provider;
  await router.replace({ query });
}

await callOnce('profile-session-bootstrap', async () => {
  await sessionStore.ensureSessionLoaded(true);
});

await callOnce('profile-topup-return', async () => {
  await processTopupReturnFromRoute();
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
            :topup-provider="sessionStore.topupProvider"
            :topup-error="sessionStore.topupError"
            @topup="startTopup"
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
