<script setup lang="ts">
const core = useCore();
const sessionStore = core.stores.session();

onMounted(async () => {
  await sessionStore.refreshMe();
});
</script>

<template>
  <div class="min-h-screen bg-grid">
    <header class="sticky top-0 z-30 border-b border-white/50 bg-white/80 backdrop-blur">
      <div class="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <NuxtLink to="/" class="flex items-center gap-2">
          <span class="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500 font-bold text-white">S</span>
          <span class="text-lg font-semibold tracking-tight">SpinBerry Store</span>
        </NuxtLink>

        <nav class="hidden items-center gap-2 md:flex">
          <NuxtLink to="/" class="nav-link">Товары</NuxtLink>
          <NuxtLink to="/spin/compose" class="nav-link">Spin</NuxtLink>
          <NuxtLink to="/profile/history" class="nav-link">История</NuxtLink>
          <NuxtLink to="/seller/catalog" class="nav-link">Кабинет продавца</NuxtLink>
          <NuxtLink to="/moderation/catalog" class="nav-link">Модерация</NuxtLink>
        </nav>

        <div class="flex items-center gap-3">
          <div v-if="sessionStore.user && sessionStore.wallet" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm">
            {{ sessionStore.wallet.balanceBerries }} ягодок
          </div>
          <div v-if="sessionStore.user" class="hidden text-sm text-neutral-600 sm:block">
            {{ sessionStore.user.name }}
          </div>
        </div>
      </div>
    </header>

    <slot />

    <footer class="border-t border-white/60 bg-white/70">
      <div class="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-neutral-600 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
        <p>SpinBerry MVP storefront</p>
        <p>Nuxt + Elysia style API + Prisma + Better Auth</p>
      </div>
    </footer>
  </div>
</template>
