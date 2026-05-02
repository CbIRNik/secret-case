<script setup lang="ts">
import { computed } from 'vue';
import { Button } from '~/components/ui/button';
import {
  createAuthProvidersFallback,
  type AuthProviderId,
  type AuthProvidersResponse,
} from '~/features/session/model/auth-providers';

const props = defineProps<{
  authError: string | null;
  returnTo?: string;
}>();

const core = useCore();
const runtimeConfig = useRuntimeConfig();
const authProvidersFallback = createAuthProvidersFallback(
  runtimeConfig.public.authProvider,
);

const { data: authProviders } = await useAsyncData<AuthProvidersResponse>(
  'auth-providers-buttons',
  () => core.api.auth.providers(),
  {
    default: () => authProvidersFallback,
  },
);

const authMode = computed(() => authProviders.value?.mode ?? authProvidersFallback.mode);
const enabledProviderIds = computed(() => {
  const providers = authProviders.value?.providers ?? [];
  return new Set(providers.filter((provider) => provider.enabled).map((provider) => provider.id));
});

function isProviderEnabled(providerId: AuthProviderId) {
  return enabledProviderIds.value.has(providerId);
}

function appendReturnTo(href: string) {
  if (!props.returnTo) {
    return href;
  }

  const separator = href.includes('?') ? '&' : '?';
  return `${href}${separator}returnTo=${encodeURIComponent(props.returnTo)}`;
}

function getProviderHref(providerId: AuthProviderId) {
  if (authMode.value === 'better-auth') {
    return appendReturnTo(`/api/auth/sign-in/social?provider=${providerId}`);
  }

  return appendReturnTo(`/api/v1/auth/mock-login?provider=${providerId}`);
}
</script>

<template>
  <div class="flex flex-col gap-3 py-4">
    <Button v-if="isProviderEnabled('google')" as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-google"
        :href="getProviderHref('google')"
      >
        Войти через Google
      </a>
    </Button>

    <Button v-if="isProviderEnabled('github')" as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-github"
        :href="getProviderHref('github')"
      >
        Войти через GitHub
      </a>
    </Button>

    <Button v-if="isProviderEnabled('yandex')" as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-yandex"
        :href="getProviderHref('yandex')"
      >
        Войти через Yandex
      </a>
    </Button>

    <Button v-if="isProviderEnabled('telegram')" as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-telegram"
        :href="getProviderHref('telegram')"
      >
        Войти через Telegram
      </a>
    </Button>

    <Button v-if="authMode === 'mock'" as-child variant="secondary" class="w-full justify-center">
      <a
        data-testid="auth-login-seller"
        :href="appendReturnTo('/api/v1/auth/mock-login?provider=google&role=SELLER')"
      >
        Войти как Seller (Mock)
      </a>
    </Button>

    <p v-if="props.authError" class="text-sm text-destructive font-medium text-center mt-2">
      {{ props.authError }}
    </p>
  </div>
</template>
