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
  <section class="rounded-lg border p-4 space-y-3">
    <h2 class="text-xl font-medium">Auth</h2>
    <div class="flex gap-3">
      <a
        v-if="!isBetterAuth"
        data-testid="auth-login-google"
        href="/api/v1/auth/mock-login?provider=google"
        class="rounded border px-3 py-2"
      >
        Login with Google
      </a>
      <button
        v-else
        data-testid="auth-login-google"
        type="button"
        class="rounded border px-3 py-2"
        @click="signInSocial('google')"
      >
        Login with Google
      </button>
      <a
        v-if="!isBetterAuth"
        data-testid="auth-login-github"
        href="/api/v1/auth/mock-login?provider=github"
        class="rounded border px-3 py-2"
      >
        Login with GitHub
      </a>
      <button
        v-else
        data-testid="auth-login-github"
        type="button"
        class="rounded border px-3 py-2"
        @click="signInSocial('github')"
      >
        Login with GitHub
      </button>
      <a
        v-if="!isBetterAuth"
        data-testid="auth-login-seller"
        href="/api/v1/auth/mock-login?provider=google&role=SELLER"
        class="rounded border px-3 py-2"
      >
        Login as Seller
      </a>
    </div>
    <p v-if="props.authError || localError" class="text-sm text-red-600">{{ localError ?? props.authError }}</p>
  </section>
</template>
