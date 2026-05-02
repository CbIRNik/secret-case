<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import AuthButtons from '~/features/session/ui/AuthButtons.vue';

type HeroSlide = {
  id: number;
  title: string;
  subtitle: string;
  cta: string;
  ctaLink: string;
};

const core = useCore();
const catalogStore = core.stores.catalog();
const sessionStore = core.stores.session();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();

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
  },
  {
    id: 2,
    title: t('home.hero.slides.pricing.title'),
    subtitle: t('home.hero.slides.pricing.subtitle'),
    cta: t('home.hero.slides.pricing.cta'),
    ctaLink: '/profile/history',
  },
  {
    id: 3,
    title: t('home.hero.slides.wallet.title'),
    subtitle: t('home.hero.slides.wallet.subtitle'),
    cta: t('home.hero.slides.wallet.cta'),
    ctaLink: '/profile',
  },
]);

const currentSlide = ref(0);
const sliderPaused = ref(false);

let heroTimer: ReturnType<typeof setInterval> | null = null;

const slideCount = computed(() => slides.value.length);
const activeSlide = computed<HeroSlide>(() => slides.value[currentSlide.value] || slides.value[0]!);
const allItems = computed(() => catalogStore.items);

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

  </main>
</template>
