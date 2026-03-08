<script setup lang="ts">
import { ArrowLeft, Ticket } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import RedeemGiftForm from '~~/app/features/gifts/ui/RedeemGiftForm.vue';

const core = useCore();
const giftStore = core.stores.giftCodes();
const { t } = useI18n();

const code = ref('');

definePageMeta({
  middleware: ['auth'],
});

async function onRedeem() {
  if (!code.value) {
    return;
  }
  await giftStore.redeemGift(code.value);
}
</script>

<template>
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-2xl items-center gap-4 px-4 sm:px-6">
        <Button as-child variant="ghost" size="icon" class="h-8 w-8">
          <NuxtLink to="/profile">
            <ArrowLeft class="size-4" />
          </NuxtLink>
        </Button>
        <div>
          <h1 class="text-lg font-semibold">{{ t('gifts.redeem.pageTitle') }}</h1>
          <p class="text-xs text-muted-foreground">{{ t('gifts.redeem.pageSubtitle') }}</p>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <Card class="surface-panel-elevated">
        <CardHeader>
          <div class="flex items-center gap-2">
            <div class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Ticket class="size-5 text-primary" />
            </div>
            <div>
              <CardTitle>{{ t('gifts.redeem.cardTitle') }}</CardTitle>
              <CardDescription>{{ t('gifts.redeem.cardDescription') }}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <RedeemGiftForm
            :code="code"
            :redeeming="giftStore.redeeming"
            :error-text="giftStore.giftError"
            :redeemed-code="giftStore.redeemedGift?.code ?? null"
            :redeemed-discount="giftStore.redeemedGift?.discountBerries ?? null"
            @submit="onRedeem"
            @update:code="code = $event"
          />
        </CardContent>
      </Card>
    </div>
  </main>
</template>
