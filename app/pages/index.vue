<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import AuthButtons from '~~/app/features/session/ui/AuthButtons.vue';
import ProfilePanel from '~~/app/features/session/ui/ProfilePanel.vue';

const core = useCore();
core.log();

const sessionStore = core.stores.session();
const catalogStore = core.stores.catalog();

const amount = ref(10000);

async function mockTopup() {
  if (!sessionStore.wallet) {
    return;
  }
  await sessionStore.mockTopup(amount.value);
}

await sessionStore.refreshMe();
await catalogStore.refresh();
</script>

<template>
  <main class="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6">
    <section class="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <Card class="rounded-3xl border-white/60 bg-white/75 backdrop-blur">
        <CardContent class="space-y-4 p-6">
      <div class="space-y-4">
        <Badge variant="secondary" class="w-fit uppercase tracking-wide">
          Marketplace + spin
        </Badge>
        <h1 class="text-4xl font-semibold tracking-tight sm:text-5xl">Витрина товаров с быстрым входом в spin-механику</h1>
        <p class="max-w-2xl text-neutral-600">
          Базовый storefront: каталог, авторизация, баланс ягодок и переход в крутку. Дальше наращиваем UX и бизнес-логику.
        </p>
        <div class="flex flex-wrap gap-3">
          <Button as-child><NuxtLink to="/spin/compose">Перейти к крутке</NuxtLink></Button>
          <Button as-child variant="outline"><NuxtLink to="/profile/history">История спинов</NuxtLink></Button>
        </div>
      </div>
        </CardContent>
      </Card>

      <Card class="shop-card">
        <CardHeader>
          <CardTitle class="text-base">Auth</CardTitle>
        </CardHeader>
        <CardContent>
        <AuthButtons :auth-error="sessionStore.authError" />
        </CardContent>
      </Card>
    </section>

    <section class="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div class="space-y-4">
        <div class="flex items-end justify-between">
          <h2 class="text-2xl font-semibold">Товары</h2>
          <p class="text-sm text-neutral-500">Всего: {{ catalogStore.items.length }}</p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Card v-for="item in catalogStore.items" :key="item.id" class="shop-card group gap-3">
            <div class="mb-4 h-28 rounded-xl bg-gradient-to-br from-amber-100 via-rose-50 to-sky-100" />
            <CardTitle class="line-clamp-2 text-base">{{ item.title }}</CardTitle>
            <p class="text-sm text-neutral-600">ID: {{ item.id }}</p>
            <div class="mt-4 flex items-center justify-between">
              <p class="text-lg font-semibold">{{ item.priceMinor }} ₽</p>
              <Button as-child variant="outline" size="sm"><NuxtLink :to="`/spin/compose`">В spin</NuxtLink></Button>
            </div>
          </Card>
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
