<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ArrowRight, ChevronLeft, ChevronRight, Cherry, Sparkles, Shield, Zap, TrendingUp } from 'lucide-vue-next';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import AuthButtons from '~/features/session/ui/AuthButtons.vue';

type HeroSlide = {
  id: number;
  title: string;
  subtitle: string;
  cta: string;
  ctaLink: string;
  highlight: string;
};

const core = useCore();
const catalogStore = core.stores.catalog();
const spinStore = core.stores.spinComposer();
const sessionStore = core.stores.session();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { pushToast } = useAppToast();
const { formatDualPriceMinor } = usePriceDisplay();
const maxSpinItems = 20;

function readQueryParam(value: unknown) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    const firstValue = value.find((item): item is string => typeof item === 'string');
    return firstValue;
  }
  return undefined;
}

function readAuthQueryMode() {
  const queryMode = readQueryParam(route.query.auth);
  if (queryMode) return queryMode;

  const queryString = route.fullPath.includes('?') ? route.fullPath.split('?')[1] : '';
  if (!queryString) return undefined;
  return readQueryParam(new URLSearchParams(queryString).get('auth'));
}

const authDialogOpen = ref(false);
const authQueryMode = computed(() => readAuthQueryMode());
const authDialogReturnTo = computed(() => readQueryParam(route.query.returnTo));
const slides = computed<HeroSlide[]>(() => [
  {
    id: 1,
    title: t('home.hero.slides.caseBuilder.title'),
    subtitle: t('home.hero.slides.caseBuilder.subtitle'),
    cta: t('home.hero.slides.caseBuilder.cta'),
    ctaLink: '/spin/compose',
    highlight: t('home.hero.slides.caseBuilder.highlight'),
  },
  {
    id: 2,
    title: t('home.hero.slides.pricing.title'),
    subtitle: t('home.hero.slides.pricing.subtitle'),
    cta: t('home.hero.slides.pricing.cta'),
    ctaLink: '/profile/history',
    highlight: t('home.hero.slides.pricing.highlight'),
  },
  {
    id: 3,
    title: t('home.hero.slides.wallet.title'),
    subtitle: t('home.hero.slides.wallet.subtitle'),
    cta: t('home.hero.slides.wallet.cta'),
    ctaLink: '/profile',
    highlight: t('home.hero.slides.wallet.highlight'),
  },
]);

const features = computed(() => [
  {
    icon: Shield,
    title: t('home.features.fair.title'),
    description: t('home.features.fair.description'),
  },
  {
    icon: Zap,
    title: t('home.features.instant.title'),
    description: t('home.features.instant.description'),
  },
  {
    icon: Sparkles,
    title: t('home.features.gifts.title'),
    description: t('home.features.gifts.description'),
  },
]);

const currentSlide = ref(0);
const sliderPaused = ref(false);

let heroTimer: ReturnType<typeof setInterval> | null = null;

const slideCount = computed(() => slides.value.length);
const activeSlide = computed<HeroSlide>(() => slides.value[currentSlide.value] || slides.value[0]!);
const allItems = computed(() => catalogStore.items);

const topItems = computed(() => [...allItems.value].sort((a, b) => b.priceMinor - a.priceMinor).slice(0, 3));
const previewItems = computed(() => allItems.value.slice(0, 6));
const selectedCountsByProductId = computed(() =>
  spinStore.selectedIds.reduce<Record<string, number>>((acc, productId) => {
    acc[productId] = (acc[productId] ?? 0) + 1;
    return acc;
  }, {}),
);
const canAddMoreToSpin = computed(() => spinStore.selectedIds.length < maxSpinItems);

async function handleAddToSpin(itemId: string, itemTitle: string) {
  const authenticated = await sessionStore.ensureSessionLoaded();
  if (!authenticated) {
    await router.push('/spin/compose');
    return;
  }

  if (!canAddMoreToSpin.value) {
    return;
  }

  const added = await spinStore.addToSpin(itemId);
  if (!added) {
    pushToast({
      title: t('toast.requestFailed'),
      description: t(spinStore.errorKey ?? 'spin.errors.generic'),
      variant: 'destructive',
    });
    return;
  }

  pushToast({
    title: t('toast.spinItemAdded'),
    description: itemTitle,
  });
}

function startHeroTimer() {
  if (slideCount.value <= 1 || sliderPaused.value) return;
  stopHeroTimer();
  heroTimer = setInterval(() => setSlide(currentSlide.value + 1), 6000);
}

function stopHeroTimer() {
  if (heroTimer) {
    clearInterval(heroTimer);
    heroTimer = null;
  }
}

function setSlide(nextIndex: number) {
  currentSlide.value = ((nextIndex % slideCount.value) + slideCount.value) % slideCount.value;
}

function pauseSlider() {
  sliderPaused.value = true;
  stopHeroTimer();
}

function resumeSlider() {
  sliderPaused.value = false;
  startHeroTimer();
}

onMounted(() => {
  if (!catalogStore.items.length && !catalogStore.loading) {
    void catalogStore.refresh();
  }
  startHeroTimer();
});

async function clearAuthDialogQuery() {
  const query = { ...route.query };
  let changed = false;

  if ('auth' in query) {
    delete query.auth;
    changed = true;
  }

  if ('returnTo' in query) {
    delete query.returnTo;
    changed = true;
  }

  if (!changed) return;
  await router.replace({ query });
}

watch(
  authQueryMode,
  (authMode) => {
    authDialogOpen.value = authMode === 'register';
  },
  { immediate: true },
);

watch(authDialogOpen, (open) => {
  if (!open && authQueryMode.value === 'register') {
    void clearAuthDialogQuery();
  }
});

onBeforeUnmount(() => stopHeroTimer());
</script>

<template>
  <main class="mx-auto w-full max-w-6xl space-y-12 px-4 py-8 sm:px-6">
    <Dialog v-model:open="authDialogOpen">
      <DialogContent class="sm:max-w-md">
        <DialogHeader class="text-center sm:text-left">
          <DialogTitle class="text-xl">{{ t('home.auth.welcomeTitle') }}</DialogTitle>
          <DialogDescription>
            {{ t('home.auth.welcomeDescription') }}
          </DialogDescription>
        </DialogHeader>
        <AuthButtons :auth-error="null" :return-to="authDialogReturnTo" />
      </DialogContent>
    </Dialog>

    <!-- Hero Section -->
    <section
      class="surface-panel-elevated hero-panel relative overflow-hidden"
      @mouseenter="pauseSlider"
      @mouseleave="resumeSlider"
      @focusin="pauseSlider"
      @focusout="resumeSlider"
    >
      <div :key="activeSlide.id" class="grid min-h-[420px] gap-8 p-5 sm:p-8 md:grid-cols-[1.2fr_0.8fr] md:gap-6 md:p-10 lg:min-h-[460px] lg:p-12">
        <div class="flex flex-col justify-center gap-5">
          <Badge class="w-fit berry-badge">
            <Cherry class="size-3.5" />
            {{ activeSlide.highlight }}
          </Badge>
          
          <h1 class="text-balance text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            {{ activeSlide.title }}
          </h1>
          
          <p class="text-pretty max-w-xl text-base text-muted-foreground sm:text-lg">
            {{ activeSlide.subtitle }}
          </p>
          
          <div class="flex flex-wrap items-center gap-3 pt-2">
            <Button as-child size="lg" class="gap-2 shadow-md">
              <NuxtLink :to="activeSlide.ctaLink">
                {{ activeSlide.cta }}
                <ArrowRight class="size-4" />
              </NuxtLink>
            </Button>
            <Button as-child variant="outline" size="lg">
              <NuxtLink to="/spin/compose">{{ t('home.hero.secondaryCta') }}</NuxtLink>
            </Button>
          </div>
        </div>

        <!-- Stats Panel -->
        <div class="flex flex-col justify-center gap-4">
          <div class="grid grid-cols-2 gap-3">
            <div class="stat-card">
              <span class="stat-value text-primary">1/N</span>
              <span class="stat-label">{{ t('home.stats.fairProbability') }}</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">{{ allItems.length }}</span>
              <span class="stat-label">{{ t('home.stats.availableItems') }}</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">20</span>
              <span class="stat-label">{{ t('home.stats.maxCaseSize') }}</span>
            </div>
            <div class="stat-card">
              <span class="stat-value text-success">100%</span>
              <span class="stat-label">{{ t('home.stats.verifiable') }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Slider Controls -->
      <div class="flex items-center gap-2 border-t border-border/40 px-4 py-3 sm:px-6">
        <button
          type="button"
          data-testid="home-hero-prev"
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-background/90 transition-colors hover:bg-background"
          :aria-label="t('home.hero.previousSlide')"
          @click="setSlide(currentSlide - 1)"
        >
          <ChevronLeft class="size-4" />
        </button>

        <div class="flex flex-1 items-center justify-center gap-1.5">
          <button
            v-for="(slide, index) in slides"
            :key="slide.id"
            type="button"
            :data-testid="`home-hero-dot-${slide.id}`"
            class="inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1 transition-colors"
            :class="index === currentSlide ? 'text-primary' : 'text-muted-foreground hover:text-foreground'"
            :aria-label="t('home.hero.slideLabel', { id: slide.id })"
            @click="setSlide(index)"
          >
            <span class="h-2 rounded-full transition-all" :class="index === currentSlide ? 'w-7 bg-primary' : 'w-2 bg-border'" />
          </button>
        </div>

        <button
          type="button"
          data-testid="home-hero-next"
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-background/90 transition-colors hover:bg-background"
          :aria-label="t('home.hero.nextSlide')"
          @click="setSlide(currentSlide + 1)"
        >
          <ChevronRight class="size-4" />
        </button>
      </div>
    </section>

    <!-- Features Section -->
    <section class="grid gap-4 sm:grid-cols-3">
      <Card v-for="feature in features" :key="feature.title" class="surface-panel group">
        <CardHeader class="pb-3">
          <div class="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <component :is="feature.icon" class="size-5" />
          </div>
          <CardTitle class="text-base">{{ feature.title }}</CardTitle>
        </CardHeader>
        <CardContent>
          <p class="text-sm text-muted-foreground">{{ feature.description }}</p>
        </CardContent>
      </Card>
    </section>

    <!-- Top Items Preview -->
    <section v-if="topItems.length > 0" class="space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-xl font-semibold">{{ t('home.topItems.title') }}</h2>
          <p class="text-sm text-muted-foreground">{{ t('home.topItems.subtitle') }}</p>
        </div>
        <Button as-child variant="ghost" size="sm" class="gap-1">
          <NuxtLink to="/catalog">
            {{ t('home.catalogPreview.openCatalog') }}
            <ArrowRight class="size-4" />
          </NuxtLink>
        </Button>
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <Card v-for="item in topItems" :key="item.id" class="shop-card group">
          <div class="mb-3 flex h-32 items-center justify-center rounded-lg bg-muted/50">
            <TrendingUp class="size-8 text-muted-foreground/50" />
          </div>
          <CardTitle class="line-clamp-2 text-base group-hover:text-primary transition-colors">{{ item.title }}</CardTitle>
          <p class="text-xs text-muted-foreground">{{ t('home.itemId', { id: item.id }) }}</p>
          <div class="mt-auto flex items-center justify-between pt-3">
            <span class="price-tag">{{ formatDualPriceMinor(item.priceMinor) }}</span>
            <Button
              size="sm"
              variant="outline"
              :disabled="!canAddMoreToSpin"
              :data-testid="`home-top-item-${item.id}-add-to-spin`"
              :data-selected="selectedCountsByProductId[item.id] ? 'true' : 'false'"
              @click="handleAddToSpin(item.id, item.title)"
            >
              {{ t('home.topItems.addToCase') }}
            </Button>
          </div>
        </Card>
      </div>
    </section>

    <!-- Catalog Preview -->
    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-semibold">{{ t('home.catalogPreview.title') }}</h2>
          <p class="text-sm text-muted-foreground">{{ t('home.catalogPreview.subtitle') }}</p>
          <p class="text-xs text-muted-foreground">{{ t('home.catalogPreview.itemsCount', { count: previewItems.length }) }}</p>
        </div>
        <Button as-child variant="outline" size="sm" class="gap-1">
          <NuxtLink to="/catalog">
            {{ t('home.catalogPreview.openCatalog') }}
            <ArrowRight class="size-4" />
          </NuxtLink>
        </Button>
      </div>

      <div v-if="previewItems.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card v-for="item in previewItems" :key="item.id" class="shop-card group">
          <div class="mb-3 flex h-24 items-center justify-center rounded-lg bg-muted/40" />
          <CardTitle class="line-clamp-2 text-base group-hover:text-primary transition-colors">{{ item.title }}</CardTitle>
          <p class="text-xs text-muted-foreground">{{ t('home.itemId', { id: item.id }) }}</p>
          <div class="mt-auto flex items-center justify-between pt-3">
            <span class="font-semibold">{{ formatDualPriceMinor(item.priceMinor) }}</span>
            <Button
              size="sm"
              variant="outline"
              :disabled="!canAddMoreToSpin"
              :data-testid="`home-preview-item-${item.id}-add-to-spin`"
              :data-selected="selectedCountsByProductId[item.id] ? 'true' : 'false'"
              @click="handleAddToSpin(item.id, item.title)"
            >
              {{ t('catalog.add') }}
            </Button>
          </div>
        </Card>
      </div>

      <Card v-else class="surface-panel">
        <CardContent class="p-4 text-sm text-muted-foreground">
          {{ t('home.catalogPreview.empty') }}
        </CardContent>
      </Card>
    </section>

    <!-- CTA Section -->
    <section class="surface-panel-elevated p-6 sm:p-8">
      <div class="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
        <div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
          <Cherry class="size-8" />
        </div>
        <div class="flex-1 space-y-2">
          <h3 class="text-xl font-semibold">{{ t('home.cta.title') }}</h3>
          <p class="text-muted-foreground">{{ t('home.cta.subtitle') }}</p>
        </div>
        <div class="flex flex-wrap justify-center gap-3 sm:justify-end">
          <Button as-child size="lg" class="shadow-md">
            <NuxtLink to="/spin/compose">
              {{ t('home.cta.primary') }}
              <ArrowRight class="ml-2 size-4" />
            </NuxtLink>
          </Button>
          <Button as-child variant="outline" size="lg">
            <NuxtLink to="/profile/history">{{ t('home.cta.secondary') }}</NuxtLink>
          </Button>
        </div>
      </div>
    </section>
  </main>
</template>
