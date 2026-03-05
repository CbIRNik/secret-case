<script setup lang="ts">
import { getAuthClient } from '~~/core/services';

const props = defineProps<{
  authError: string | null;
}>();

const config = useRuntimeConfig();
const isBetterAuth = computed(() => config.public.authProvider === 'better-auth');
const localError = ref<string | null>(null);

async function signInSocial(provider: 'google' | 'github') {
  if (!isBetterAuth.value) {
    window.location.href = `/api/v1/auth/mock-login?provider=${provider}`;
    return;
  }

  localError.value = null;
  const client = getAuthClient();
  if (!client) {
    localError.value = 'Auth client is not available on server';
    return;
  }

  const response = await client.signIn.social({
    provider,
    callbackURL: '/',
  });

  if (response?.error) {
    localError.value = response.error.message ?? 'OAuth sign-in failed';
    return;
  }

  const url = response?.data?.url;
  if (url) {
    window.location.href = url;
  }
}
</script>

<template>
  <section class="space-y-3">
    <h2 class="text-lg font-semibold">Вход</h2>
    <div class="flex flex-wrap gap-2">
      <a
        v-if="!isBetterAuth"
        data-testid="auth-login-google"
        href="/api/v1/auth/mock-login?provider=google"
        class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-50"
      >
        Login with Google
      </a>
      <button
        v-else
        data-testid="auth-login-google"
        type="button"
        class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-50"
        @click="signInSocial('google')"
      >
        Login with Google
      </button>
      <a
        v-if="!isBetterAuth"
        data-testid="auth-login-github"
        href="/api/v1/auth/mock-login?provider=github"
        class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-50"
      >
        Login with GitHub
      </a>
      <button
        v-else
        data-testid="auth-login-github"
        type="button"
        class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-50"
        @click="signInSocial('github')"
      >
        Login with GitHub
      </button>
      <a
        v-if="!isBetterAuth"
        data-testid="auth-login-seller"
        href="/api/v1/auth/mock-login?provider=google&role=SELLER"
        class="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-medium hover:bg-neutral-50"
      >
        Login as Seller
      </a>
    </div>
    <p v-if="props.authError || localError" class="text-sm text-rose-700">{{ localError ?? props.authError }}</p>
  </section>
</template>
