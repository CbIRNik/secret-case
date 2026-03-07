<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowRight, ChevronLeft, ChevronRight, Cherry, Sparkles, Shield, Zap, TrendingUp, Search, LayoutGrid, List } from 'lucide-vue-next';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';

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

const slides: HeroSlide[] = [
  {
    id: 1,
    title: 'Build Your Case, Spin for Prizes',
    subtitle: 'Select up to 20 items, get a transparent quote, and spin with provably fair 1/N odds. Every spin is recorded and verifiable.',
    cta: 'Start Building',
    ctaLink: '/spin/compose',
    highlight: 'Fair Play Guaranteed',
  },
  {
    id: 2,
    title: 'Transparent Pricing, No Surprises',
    subtitle: 'Prices are locked before you spin. See exactly what you pay: average item price plus a small commission. No hidden fees.',
    cta: 'View History',
    ctaLink: '/profile/history',
    highlight: 'Price Breakdown Included',
  },
  {
    id: 3,
    title: 'Your Wallet, Your Control',
    subtitle: 'Top up your berry balance, track every transaction, and manage your spin history all in one place.',
    cta: 'Open Profile',
    ctaLink: '/profile',
    highlight: 'Full Ledger Access',
  },
];

const features = [
  {
    icon: Shield,
    title: 'Provably Fair',
    description: 'Every spin uses verifiable 1/N probability. No weighted outcomes.',
  },
  {
    icon: Zap,
    title: 'Instant Results',
    description: 'Spin results are determined and recorded immediately.',
  },
  {
    icon: Sparkles,
    title: 'Gift Codes',
    description: 'Redeem gift codes for bonus berries on your spins.',
  },
];

const currentSlide = ref(0);
const selectedCategory = ref('all');
const searchQuery = ref('');
const sortBy = ref<'popular' | 'price_asc' | 'price_desc'>('popular');
const viewMode = ref<'grid' | 'list'>('grid');
const sliderPaused = ref(false);

let heroTimer: ReturnType<typeof setInterval> | null = null;

const slideCount = slides.length;
const activeSlide = computed<HeroSlide>(() => slides[currentSlide.value] || slides[0]!);
const allItems = computed(() => catalogStore.items);

const categories = computed(() => {
  const result = [{ id: 'all', name: 'All Items' }];
  const has = (matcher: RegExp) => allItems.value.some((item: { title: string }) => matcher.test(item.title.toLowerCase()));
  
  if (has(/iphone|samsung|xiaomi|mac|laptop|smart|phone|camera|electronic/i)) {
    result.push({ id: 'tech', name: 'Tech' });
  }
  if (has(/shirt|jeans|jacket|dress|shoes|fashion/i)) {
    result.push({ id: 'fashion', name: 'Fashion' });
  }
  if (has(/home|kitchen|furniture|decor/i)) {
    result.push({ id: 'home', name: 'Home' });
  }
  
  return result;
});

const filteredItems = computed(() => {
  let result = [...allItems.value];

  if (searchQuery.value.trim()) {
    const query = searchQuery.value.trim().toLowerCase();
    result = result.filter((item) => item.title.toLowerCase().includes(query) || item.id.toLowerCase().includes(query));
  }

  if (selectedCategory.value !== 'all') {
    const map: Record<string, RegExp> = {
      tech: /iphone|samsung|xiaomi|mac|laptop|smart|phone|camera|electronic/i,
      fashion: /shirt|jeans|jacket|dress|shoes|fashion/i,
      home: /home|kitchen|furniture|decor/i,
    };
    const matcher = map[selectedCategory.value];
    if (matcher) {
      result = result.filter((item) => matcher.test(item.title.toLowerCase()));
    }
  }

  if (sortBy.value === 'price_asc') {
    result.sort((a, b) => a.priceMinor - b.priceMinor);
  } else if (sortBy.value === 'price_desc') {
    result.sort((a, b) => b.priceMinor - a.priceMinor);
  }

  return result;
});

const topItems = computed(() => [...allItems.value].sort((a, b) => b.priceMinor - a.priceMinor).slice(0, 3));

function startHeroTimer() {
  if (slideCount <= 1 || sliderPaused.value) return;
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
  currentSlide.value = ((nextIndex % slideCount) + slideCount) % slideCount;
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

onBeforeUnmount(() => stopHeroTimer());
</script>

<template>
  <main class="mx-auto w-full max-w-6xl space-y-12 px-4 py-8 sm:px-6">
    <!-- Hero Section -->
    <section
      class="surface-panel-elevated hero-panel relative overflow-hidden"
      @mouseenter="pauseSlider"
      @mouseleave="resumeSlider"
      @focusin="pauseSlider"
      @focusout="resumeSlider"
    >
      <div :key="activeSlide.id" class="grid gap-6 p-6 sm:p-8 md:grid-cols-[1.2fr_0.8fr] md:p-10 lg:p-12">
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
              <NuxtLink to="/spin/compose">Open Case Builder</NuxtLink>
            </Button>
          </div>
        </div>

        <!-- Stats Panel -->
        <div class="flex flex-col justify-center gap-4">
          <div class="grid grid-cols-2 gap-3">
            <div class="stat-card">
              <span class="stat-value text-primary">1/N</span>
              <span class="stat-label">Fair Probability</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">{{ allItems.length }}</span>
              <span class="stat-label">Available Items</span>
            </div>
            <div class="stat-card">
              <span class="stat-value">20</span>
              <span class="stat-label">Max Case Size</span>
            </div>
            <div class="stat-card">
              <span class="stat-value text-success">100%</span>
              <span class="stat-label">Verifiable</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Slider Controls -->
      <div class="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2 sm:bottom-6">
        <button
          v-for="(slide, index) in slides"
          :key="slide.id"
          type="button"
          class="h-2 rounded-full transition-all"
          :class="index === currentSlide ? 'w-8 bg-primary' : 'w-2 bg-border hover:bg-muted-foreground'"
          :aria-label="`Slide ${slide.id}`"
          @click="setSlide(index)"
        />
      </div>

      <button
        type="button"
        class="absolute left-3 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full border bg-background/90 p-2 transition-colors hover:bg-background sm:inline-flex"
        aria-label="Previous slide"
        @click="setSlide(currentSlide - 1)"
      >
        <ChevronLeft class="size-4" />
      </button>
      <button
        type="button"
        class="absolute right-3 top-1/2 hidden -translate-y-1/2 items-center justify-center rounded-full border bg-background/90 p-2 transition-colors hover:bg-background sm:inline-flex"
        aria-label="Next slide"
        @click="setSlide(currentSlide + 1)"
      >
        <ChevronRight class="size-4" />
      </button>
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
          <h2 class="text-xl font-semibold">Premium Items</h2>
          <p class="text-sm text-muted-foreground">High-value items for bigger cases</p>
        </div>
        <Button as-child variant="ghost" size="sm" class="gap-1">
          <NuxtLink to="/spin/compose">
            View All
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
          <p class="text-xs text-muted-foreground">ID: {{ item.id }}</p>
          <div class="mt-auto flex items-center justify-between pt-3">
            <span class="price-tag">{{ (item.priceMinor / 100).toLocaleString() }} RUB</span>
            <Button as-child size="sm" variant="outline">
              <NuxtLink to="/spin/compose">Add to Case</NuxtLink>
            </Button>
          </div>
        </Card>
      </div>
    </section>

    <!-- Catalog Section -->
    <section class="space-y-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-2xl font-semibold">Item Catalog</h2>
          <p class="text-sm text-muted-foreground">{{ filteredItems.length }} items available for your case</p>
        </div>
      </div>

      <!-- Filters -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div class="relative flex-1 max-w-md">
          <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input v-model="searchQuery" class="pl-9" placeholder="Search items..." />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            v-for="category in categories"
            :key="category.id"
            type="button"
            class="inline-flex items-center rounded-full px-3 py-1.5 text-sm font-medium transition-colors"
            :class="selectedCategory === category.id 
              ? 'bg-primary text-primary-foreground' 
              : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'"
            @click="selectedCategory = category.id"
          >
            {{ category.name }}
          </button>
        </div>

        <div class="flex items-center gap-2 sm:ml-auto">
          <select
            v-model="sortBy"
            class="h-9 rounded-lg border bg-background px-3 text-sm"
          >
            <option value="popular">Default</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          <div class="flex rounded-lg border">
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center transition-colors"
              :class="viewMode === 'grid' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'"
              @click="viewMode = 'grid'"
            >
              <LayoutGrid class="size-4" />
            </button>
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center transition-colors"
              :class="viewMode === 'list' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'"
              @click="viewMode = 'list'"
            >
              <List class="size-4" />
            </button>
          </div>
        </div>
      </div>

      <!-- Grid View -->
      <div v-if="viewMode === 'grid'" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card v-for="item in filteredItems" :key="item.id" class="shop-card group">
          <div class="mb-3 flex h-24 items-center justify-center rounded-lg bg-muted/40" />
          <CardTitle class="line-clamp-2 text-base group-hover:text-primary transition-colors">{{ item.title }}</CardTitle>
          <p class="text-xs text-muted-foreground">ID: {{ item.id }}</p>
          <div class="mt-auto flex items-center justify-between pt-3">
            <span class="font-semibold">{{ (item.priceMinor / 100).toLocaleString() }} RUB</span>
            <Button as-child size="sm" variant="outline">
              <NuxtLink to="/spin/compose">Add</NuxtLink>
            </Button>
          </div>
        </Card>
      </div>

      <!-- List View -->
      <div v-else class="space-y-2">
        <Card v-for="item in filteredItems" :key="item.id" class="surface-panel">
          <CardContent class="flex items-center justify-between gap-4 p-4">
            <div class="min-w-0 space-y-0.5">
              <p class="truncate font-medium">{{ item.title }}</p>
              <p class="text-xs text-muted-foreground">ID: {{ item.id }}</p>
            </div>
            <div class="flex items-center gap-4">
              <span class="whitespace-nowrap font-semibold">{{ (item.priceMinor / 100).toLocaleString() }} RUB</span>
              <Button as-child size="sm" variant="outline">
                <NuxtLink to="/spin/compose">Add</NuxtLink>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>

    <!-- CTA Section -->
    <section class="surface-panel-elevated p-6 sm:p-8">
      <div class="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
        <div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
          <Cherry class="size-8" />
        </div>
        <div class="flex-1 space-y-2">
          <h3 class="text-xl font-semibold">Ready to Start Spinning?</h3>
          <p class="text-muted-foreground">Build your first case with items from our catalog and experience fair, transparent prize draws.</p>
        </div>
        <div class="flex flex-wrap justify-center gap-3 sm:justify-end">
          <Button as-child size="lg" class="shadow-md">
            <NuxtLink to="/spin/compose">
              Build a Case
              <ArrowRight class="ml-2 size-4" />
            </NuxtLink>
          </Button>
          <Button as-child variant="outline" size="lg">
            <NuxtLink to="/profile/history">View History</NuxtLink>
          </Button>
        </div>
      </div>
    </section>
  </main>
</template>
