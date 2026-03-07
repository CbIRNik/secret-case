<script setup lang="ts">
import { computed, ref } from 'vue';
import { Cherry, ArrowLeft } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import SpinControls from '~~/app/features/spin/ui/SpinControls.vue';
import SpinProductsList from '~~/app/features/spin/ui/SpinProductsList.vue';

const core = useCore();
const spinStore = core.stores.spinComposer();
const abStore = core.stores.abFlags();

definePageMeta({
  middleware: ['auth'],
});

// Extended store with exclusion support
const excludedIds = ref<string[]>([]);

const activeCount = computed(() => {
  return spinStore.selectedIds.filter(id => !excludedIds.value.includes(id)).length;
});

function handleAdd(productId: string) {
  spinStore.addToSpin(productId);
}

function handleRemove(productId: string) {
  spinStore.selectedIds = spinStore.selectedIds.filter(id => id !== productId);
  excludedIds.value = excludedIds.value.filter(id => id !== productId);
}

function handleExclude(productId: string) {
  if (!excludedIds.value.includes(productId)) {
    excludedIds.value.push(productId);
  }
}

function handleInclude(productId: string) {
  excludedIds.value = excludedIds.value.filter(id => id !== productId);
}

await callOnce('spin-compose-bootstrap', async () => {
  await Promise.all([
    abStore.load(['spin_button_variant']),
    spinStore.loadProducts(),
  ]);
});
</script>

<template>
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button as-child variant="ghost" size="icon" class="h-8 w-8">
            <NuxtLink to="/">
              <ArrowLeft class="size-4" />
            </NuxtLink>
          </Button>
          <div>
            <h1 class="text-lg font-semibold">Case Builder</h1>
            <p class="text-xs text-muted-foreground">Select items, exclude some, spin to win</p>
          </div>
        </div>
        <div class="berry-badge">
          <Cherry class="size-4" />
          <span>Fair 1/N Odds</span>
        </div>
      </div>
    </div>

    <!-- Main Content -->
    <div class="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <div class="grid gap-6 lg:grid-cols-[1fr_380px]">
        <!-- Left: Products -->
        <div class="space-y-6">
          <SpinProductsList 
            :products="spinStore.products" 
            :selected-ids="spinStore.selectedIds"
            :excluded-ids="excludedIds"
            :max-items="20"
            @add="handleAdd"
            @remove="handleRemove"
            @exclude="handleExclude"
            @include="handleInclude"
          />
        </div>

        <!-- Right: Controls (Sticky) -->
        <div>
          <SpinControls
            :selected-count="spinStore.selectedCount"
            :excluded-count="excludedIds.length"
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
        </div>
      </div>
    </div>
  </main>
</template>
