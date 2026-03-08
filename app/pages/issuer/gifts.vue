<script setup lang="ts">
import { ArrowLeft, Gift } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import IssueGiftForm from '~~/app/features/gifts/ui/IssueGiftForm.vue';

const core = useCore();
const giftStore = core.stores.giftCodes();
const { t } = useI18n();

definePageMeta({
  middleware: ['seller'],
});

const maxUses = ref(1);
const discountBerries = ref(50);
const ttlHours = ref(0);

async function onCreateGift() {
  await giftStore.createGift({
    maxUses: maxUses.value,
    discountBerries: discountBerries.value,
    ttlHours: ttlHours.value > 0 ? ttlHours.value : undefined,
  });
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
          <h1 class="text-lg font-semibold">{{ t('gifts.issue.pageTitle') }}</h1>
          <p class="text-xs text-muted-foreground">{{ t('gifts.issue.pageSubtitle') }}</p>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <Card class="surface-panel-elevated">
        <CardHeader>
          <div class="flex items-center gap-2">
            <div class="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Gift class="size-5 text-primary" />
            </div>
            <div>
              <CardTitle>{{ t('gifts.issue.cardTitle') }}</CardTitle>
              <CardDescription>{{ t('gifts.issue.cardDescription') }}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <IssueGiftForm
            :max-uses="maxUses"
            :discount-berries="discountBerries"
            :ttl-hours="ttlHours"
            :creating="giftStore.creating"
            :error-text="giftStore.giftError"
            :created-code="giftStore.createdGift?.code ?? null"
            :created-discount="giftStore.createdGift?.discountBerries ?? null"
            @submit="onCreateGift"
            @update:max-uses="maxUses = $event"
            @update:discount-berries="discountBerries = $event"
            @update:ttl-hours="ttlHours = $event"
          />
        </CardContent>
      </Card>
    </div>
  </main>
</template>
