<script setup lang="ts">
defineProps<{
  authError: string | null;
}>();
</script>

<template>
  <section class="rounded-lg border p-4 space-y-3">
    <h2 class="text-xl font-medium">Auth</h2>
    <div class="flex gap-3">
      <a
        data-testid="auth-login-google"
        href="/api/v1/auth/mock-login?provider=google"
        class="rounded border px-3 py-2"
      >
        Login with Google
      </a>
      <a
        data-testid="auth-login-github"
        href="/api/v1/auth/mock-login?provider=github"
        class="rounded border px-3 py-2"
      >
        Login with GitHub
      </a>
      <a
        data-testid="auth-login-seller"
        href="/api/v1/auth/mock-login?provider=google&role=SELLER"
        class="rounded border px-3 py-2"
      >
        Login as Seller
      </a>
    </div>
    <p v-if="authError" class="text-sm text-red-600">{{ authError }}</p>
  </section>
</template>
