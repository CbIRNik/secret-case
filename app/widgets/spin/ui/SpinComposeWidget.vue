<script setup lang="ts">
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Progress } from '~/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { Sparkles, TriangleAlert } from 'lucide-vue-next';
import SpinControls from '~~/app/features/spin/ui/SpinControls.vue';
import SpinProductsList from '~~/app/features/spin/ui/SpinProductsList.vue';

const core = useCore();
const sessionStore = core.stores.session();
const spinStore = core.stores.spinComposer();
const abStore = core.stores.abFlags();

const selectionProgress = computed(() => Math.min(100, Math.round((spinStore.selectedCount / 20) * 100)));

const { data: session } = await useFetch<{ authenticated: boolean }>('/api/v1/auth/session');
if (!session.value?.authenticated) {
  await navigateTo('/');
}

await sessionStore.refreshMe();
await abStore.load(['spin_button_variant']);
await spinStore.loadProducts();
</script>

<template>
  <main class="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
    <Card class="surface-panel">
      <CardHeader class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <CardTitle class="text-2xl">Spin Composer</CardTitle>
          <Badge variant="secondary">Лимит 20 товаров</Badge>
        </div>
        <CardDescription>
          Добавьте товары в кейс, запросите quote и только затем запускайте крутку.
        </CardDescription>
        <div class="space-y-2 rounded-xl border border-border/70 bg-muted/40 p-4">
          <div class="flex items-center justify-between text-sm">
            <span class="text-muted-foreground">Заполненность кейса</span>
            <span class="font-medium">{{ spinStore.selectedCount }}/20</span>
          </div>
          <Progress :model-value="selectionProgress" class="h-2" />
        </div>
      </CardHeader>
    </Card>

    <div class="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <Card class="surface-panel">
        <CardHeader>
          <CardTitle class="text-lg">Каталог для крутки</CardTitle>
          <CardDescription>Нажмите "Add to spin" на нужных товарах.</CardDescription>
        </CardHeader>
        <CardContent>
          <SpinProductsList :products="spinStore.products" @add="spinStore.addToSpin" />
        </CardContent>
      </Card>

      <div class="space-y-4">
        <Alert v-if="spinStore.errorText" variant="destructive">
          <TriangleAlert class="size-4" />
          <AlertTitle>Операция не выполнена</AlertTitle>
          <AlertDescription>{{ spinStore.errorText }}</AlertDescription>
        </Alert>

        <Alert v-else class="border-border/70 bg-muted/30">
          <Sparkles class="size-4" />
          <AlertTitle>Подсказка</AlertTitle>
          <AlertDescription>
            Если Spin недоступен, сначала нажмите "Get quote". Quote обязателен по бизнес-правилам.
          </AlertDescription>
        </Alert>

        <Card class="surface-panel">
          <CardContent class="pt-6">
            <Tabs default-value="control" class="w-full">
              <TabsList class="mb-4 w-full">
                <TabsTrigger value="control">Управление</TabsTrigger>
                <TabsTrigger value="help">Правила</TabsTrigger>
              </TabsList>

              <TabsContent value="control">
                <SpinControls
                  :selected-count="spinStore.selectedCount"
                  :promo-code="spinStore.promoCode"
                  :gift-code="spinStore.giftCode"
                  :spinning="spinStore.spinning"
                  :error-text="spinStore.errorText"
                  :quote="spinStore.quote"
                  :spin-result="spinStore.spinResult"
                  :cta-variant="abStore.getStringFlag('spin_button_variant', 'primary') as 'primary' | 'secondary'"
                  @quote="spinStore.fetchQuote"
                  @spin="spinStore.submitSpin"
                  @update:promo-code="spinStore.promoCode = $event"
                  @update:gift-code="spinStore.giftCode = $event"
                />
              </TabsContent>

              <TabsContent value="help" class="space-y-3 text-sm text-muted-foreground">
                <p>1. Добавьте хотя бы 1 товар в кейс.</p>
                <p>2. Опционально введите promo/gift code.</p>
                <p>3. Нажмите <span class="font-medium text-foreground">Get quote</span>.</p>
                <p>4. Проверьте цену и odds 1/N, затем нажмите <span class="font-medium text-foreground">Spin now</span>.</p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  </main>
</template>
