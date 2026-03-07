<script setup lang="ts">
import { Button } from '~/components/ui/button';

const props = defineProps<{
  authError: string | null;
}>();
</script>

<template>
  <div class="flex flex-col gap-3 py-4">
    <Button as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-google"
        href="/api/v1/auth/mock-login?provider=google"
      >
        Войти через Google
      </a>
    </Button>

    <Button as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-github"
        href="/api/v1/auth/mock-login?provider=github"
      >
        Войти через GitHub
      </a>
    </Button>

    <Button as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-yandex"
        href="/api/v1/auth/mock-login?provider=yandex"
      >
        Войти через Yandex
      </a>
    </Button>

    <Button as-child variant="outline" class="w-full justify-center">
      <a
        data-testid="auth-login-telegram"
        href="/api/v1/auth/mock-login?provider=telegram"
      >
        Войти через Telegram
      </a>
    </Button>

    <Button as-child variant="secondary" class="w-full justify-center">
      <a
        data-testid="auth-login-seller"
        href="/api/v1/auth/mock-login?provider=google&role=SELLER"
      >
        Войти как Seller (Mock)
      </a>
    </Button>

    <p v-if="props.authError" class="text-sm text-destructive font-medium text-center mt-2">
      {{ props.authError }}
    </p>
  </div>
</template>
