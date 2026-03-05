<script setup lang="ts">
import { useSessionStore } from '~~/core/stores';
import AuthButtons from '~~/app/features/session/ui/AuthButtons.vue';
import ProfilePanel from '~~/app/features/session/ui/ProfilePanel.vue';

const core = useNuxtApp().$core;
core.log();

const sessionStore = useSessionStore();
const { data: catalog } = await useFetch<{ items: Array<{ id: string; title: string; priceMinor: number }> }>(
  '/api/v1/catalog/products',
);

const amount = ref(10000);

async function mockTopup() {
  if (!sessionStore.wallet) {
    return;
  }
  await sessionStore.mockTopup(amount.value);
}

await sessionStore.refreshMe();
</script>

<template>
  <main class="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6">
    <section class="grid gap-6 rounded-3xl border border-white/60 bg-white/75 p-6 shadow-sm backdrop-blur lg:grid-cols-[1.3fr_1fr]">
      <div class="space-y-4">
        <p class="inline-flex rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-rose-700">
          Marketplace + spin
        </p>
        <h1 class="text-4xl font-semibold tracking-tight sm:text-5xl">Витрина товаров с быстрым входом в spin-механику</h1>
        <p class="max-w-2xl text-neutral-600">
          Базовый storefront: каталог, авторизация, баланс ягодок и переход в крутку. Дальше наращиваем UX и бизнес-логику.
        </p>
        <div class="flex flex-wrap gap-3">
          <NuxtLink to="/spin/compose" class="rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700">
            Перейти к крутке
          </NuxtLink>
          <NuxtLink to="/profile/history" class="rounded-xl border border-neutral-300 bg-white px-4 py-2 text-sm font-medium hover:bg-neutral-50">
            История спинов
          </NuxtLink>
        </div>
      </div>

      <div class="shop-card space-y-4">
        <AuthButtons :auth-error="sessionStore.authError" />
      </div>
    </section>

    <section class="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div class="space-y-4">
        <div class="flex items-end justify-between">
          <h2 class="text-2xl font-semibold">Товары</h2>
          <p class="text-sm text-neutral-500">Всего: {{ catalog?.items?.length ?? 0 }}</p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <article v-for="item in catalog?.items ?? []" :key="item.id" class="shop-card group">
            <div class="mb-4 h-28 rounded-xl bg-gradient-to-br from-amber-100 via-rose-50 to-sky-100" />
            <h3 class="line-clamp-2 text-base font-semibold">{{ item.title }}</h3>
            <p class="mt-2 text-sm text-neutral-600">ID: {{ item.id }}</p>
            <div class="mt-4 flex items-center justify-between">
              <p class="text-lg font-semibold">{{ item.priceMinor }} ₽</p>
              <NuxtLink
                :to="`/spin/compose`"
                class="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium transition group-hover:bg-neutral-100"
              >
                В spin
              </NuxtLink>
            </div>
          </article>
        </div>
      </div>

      <section v-if="sessionStore.user && sessionStore.wallet" class="shop-card h-fit">
        <ProfilePanel
          :user="sessionStore.user"
          :wallet="sessionStore.wallet"
          :amount="amount"
          :topup-state="sessionStore.topupState"
          @topup="mockTopup"
          @update:amount="amount = $event"
        />
      </section>
      <section v-else class="shop-card h-fit">
        <h3 class="text-lg font-semibold">Профиль</h3>
        <p class="mt-2 text-sm text-neutral-600">Войди через OAuth, чтобы увидеть баланс и действия пользователя.</p>
      </section>
    </section>
  </main>
</template>
