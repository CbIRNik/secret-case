<script setup lang="ts">
import { Button } from '~/components/ui/button';

const props = defineProps<{
  authError: string | null;
}>();

const core = useCore();
const config = useRuntimeConfig();
const isBetterAuth = computed(() => config.public.authProvider === 'better-auth');
const localError = ref<string | null>(null);

async function signInSocial(provider: 'google' | 'github') {
  if (!isBetterAuth.value) {
    window.location.href = `/api/v1/auth/mock-login?provider=${provider}`;
    return;
  }

  localError.value = null;
  const client = core.services.authClient();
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
      <Button v-if="!isBetterAuth" as-child variant="outline">
        <a
          data-testid="auth-login-google"
          href="/api/v1/auth/mock-login?provider=google"
        >
          Login with Google
        </a>
      </Button>
      <Button
        v-else
        data-testid="auth-login-google"
        type="button"
        variant="outline"
        @click="signInSocial('google')"
      >
        Login with Google
      </Button>
      <Button v-if="!isBetterAuth" as-child variant="outline">
        <a
          data-testid="auth-login-github"
          href="/api/v1/auth/mock-login?provider=github"
        >
          Login with GitHub
        </a>
      </Button>
      <Button
        v-else
        data-testid="auth-login-github"
        type="button"
        variant="outline"
        @click="signInSocial('github')"
      >
        Login with GitHub
      </Button>
      <Button v-if="!isBetterAuth" as-child variant="outline">
        <a
          data-testid="auth-login-seller"
          href="/api/v1/auth/mock-login?provider=google&role=SELLER"
        >
          Login as Seller
        </a>
      </Button>
    </div>
    <p v-if="props.authError || localError" class="text-sm text-rose-700">{{ localError ?? props.authError }}</p>
  </section>
</template>
