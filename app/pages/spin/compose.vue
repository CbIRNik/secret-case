<script setup lang="ts">
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import SpinComposeHeader from "~~/app/features/spin/ui/SpinComposeHeader.vue";
import SpinControls from "~~/app/features/spin/ui/SpinControls.vue";
import SpinControlsSkeleton from "~~/app/features/spin/ui/SpinControlsSkeleton.vue";
import SpinProductsList from "~~/app/features/spin/ui/SpinProductsList.vue";
import SpinProductsListSkeleton from "~~/app/features/spin/ui/SpinProductsListSkeleton.vue";
import { useSpinComposePage } from "~~/app/features/spin/model/useSpinComposePage";

const router = useRouter();
const { t } = useI18n();

definePageMeta({
  middleware: ["auth"],
});

const {
  animationVariant,
  ctaVariant,
  handleExclude,
  handleInclude,
  handleQuote,
  handleRemove,
  handleSpin,
  isOnline,
  spinStore,
  spinTips,
} = await useSpinComposePage();
</script>

<template>
  <main class="spin-compose-main">
    <SpinComposeHeader
      :badge-label="t('spin.equalOdds')"
      :subtitle="t('seo.defaultDescription')"
      :title="t('seo.route.spin')"
      @back="router.back()"
    />

    <section class="spin-compose-shell">
      <Alert
        v-if="!isOnline"
        variant="destructive"
        class="border-warning/50 bg-warning/10 text-foreground"
      >
        <AlertTitle>{{ t("spin.offlineTitle") }}</AlertTitle>
        <AlertDescription>{{ t("spin.offlineDescription") }}</AlertDescription>
      </Alert>

      <ClientOnly>
        <div class="spin-compose-grid">
          <SpinControls
            class="h-full min-h-0"
            :selected-count="spinStore.selectedCount"
            :excluded-count="spinStore.excludedIds.length"
            :code="spinStore.code"
            :spinning="spinStore.spinning"
            :loading="spinStore.loading"
            :quote-loading="spinStore.quoteLoading"
            :offline="!isOnline"
            :quote="spinStore.quote"
            :spin-result="spinStore.spinResult"
            :cta-variant="ctaVariant"
            :animation-variant="animationVariant"
            :tip-items="spinTips"
            @quote="handleQuote"
            @spin="handleSpin"
            @update:code="spinStore.code = $event"
          />

          <SpinProductsList
            class="h-full min-h-0"
            :products="spinStore.products"
            :selected-items="spinStore.selectedItems"
            :excluded-selection-ids="spinStore.excludedIds"
            :loading="spinStore.loading"
            @remove="handleRemove"
            @exclude="handleExclude"
            @include="handleInclude"
          />
        </div>

        <template #fallback>
          <div class="spin-compose-grid">
            <SpinControlsSkeleton class="h-full min-h-0" :tip-items="spinTips" />
            <SpinProductsListSkeleton class="h-full min-h-0" />
          </div>
        </template>
      </ClientOnly>
    </section>
  </main>
</template>

<style scoped>
.spin-compose-main {
  overflow-anchor: none;
  overflow-x: clip;
}

.spin-compose-shell {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: min(100%, 76rem);
  margin-inline: auto;
  padding: 1rem 1rem 1.5rem;
  scrollbar-gutter: stable both-edges;
}

.spin-compose-grid {
  display: grid;
  gap: 1.25rem;
  min-width: 0;
  align-items: stretch;
}

.spin-compose-grid > * {
  min-width: 0;
  min-height: 0;
}

@media (min-width: 640px) {
  .spin-compose-shell {
    padding-inline: 1.5rem;
    padding-top: 1.25rem;
    padding-bottom: 1.75rem;
  }
}

@media (min-width: 1024px) {
  .spin-compose-shell {
    gap: 1.5rem;
    padding-top: 1.5rem;
    padding-bottom: 2rem;
  }

  .spin-compose-grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    height: clamp(44rem, 82vh, 50rem);
  }
}
</style>
