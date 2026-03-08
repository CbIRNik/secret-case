<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import ProfilePanel from '~~/app/features/session/ui/ProfilePanel.vue';

const core = useCore();
const sessionStore = core.stores.session();
const amount = ref(0);
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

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

  const roundedAmount = Number.isFinite(amount.value) ? Math.round(amount.value) : 0;
  const normalizedAmount = Math.max(0, roundedAmount);
  if (normalizedAmount < 1000) {
    return;
  }

  try {
    const result = await sessionStore.startTopupFlow(normalizedAmount);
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
  } catch {
    // Error is already normalized and stored in sessionStore.topupError.
  }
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
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="h-8 w-8"
          @click="router.back()"
        >
          <ArrowLeft class="size-4" />
        </Button>
        <div>
          <h1 class="text-lg font-semibold">{{ t('profile.overview.title') }}</h1>
          <p class="text-xs text-muted-foreground">{{ t('profile.overview.subtitle') }}</p>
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
          <p>{{ t('profile.overview.notSignedIn') }}</p>
        </div>
      </div>
    </div>
  </main>
</template>
