<script setup lang="ts">
import { computed } from 'vue';
import { ArrowLeft } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import ProfilePanel from '~~/app/features/session/ui/ProfilePanel.vue';

const core = useCore();
const sessionStore = core.stores.session();
const amount = ref(0);
const route = useRoute();
const router = useRouter();
const runtimeConfig = useRuntimeConfig();
const { t, te } = useI18n();
const { pushToast } = useAppToast();
const { formatBerries } = usePriceDisplay();

definePageMeta({
  middleware: ['auth'],
});

const walletBerriesRate = computed(() => {
  const parsedRate = Number(runtimeConfig.public.walletBerriesRate);
  return Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 10;
});

function readQueryParam(value: unknown) {
  return typeof value === 'string' ? value : undefined;
}

function resetTopupAmount() {
  amount.value = 0;
}

function formatCreditedBerries(value?: number) {
  return formatBerries(value ?? 0, 2, 0);
}

function getTopupErrorToast(error: unknown) {
  if (error instanceof Error && te(error.message)) {
    return t(error.message);
  }

  if (sessionStore.topupError && te(sessionStore.topupError)) {
    return t(sessionStore.topupError);
  }

  return t('profile.panel.topup.errors.generic');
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
    const estimatedCreditedBerries = normalizedAmount / walletBerriesRate.value;
    const topupPromise = sessionStore.startTopupFlow(normalizedAmount).then((result) => {
      if (result.action === 'failed') {
        throw new Error('toast.topupFailed');
      }
      if (result.action === 'canceled') {
        throw new Error('toast.topupCanceled');
      }
      return result;
    });

    pushToast({
      promise: topupPromise,
      loading: t('toast.topupLoading'),
      success: (result) => {
        if (result.action === 'redirect') {
          return t('toast.topupRedirect');
        }
        if (result.action === 'pending') {
          return t('toast.topupPending');
        }
        return t('toast.topupSuccess', {
          berries: formatCreditedBerries(result.creditedBerries ?? estimatedCreditedBerries),
        });
      },
      error: (error) => getTopupErrorToast(error),
    });

    const result = await topupPromise;
    if (result.action === 'confirmed' || result.action === 'completed') {
      resetTopupAmount();
    }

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

  if (handled.status === 'done') {
    resetTopupAmount();
    pushToast({
      title: t('toast.topupSuccess', {
        berries: formatCreditedBerries(handled.creditedBerries),
      }),
    });
  } else if (handled.status === 'failed') {
    pushToast({
      title: t('toast.topupFailed'),
      variant: 'destructive',
    });
  } else if (handled.status === 'canceled') {
    pushToast({
      title: t('toast.topupCanceled'),
      variant: 'destructive',
    });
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
