<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { ArrowRight, ChevronLeft, ChevronRight, Flame, Search, SlidersHorizontal, Star } from 'lucide-vue-next';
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
  emoji: string;
};

type CatalogCategory = {
  id: string;
  name: string;
  emoji: string;
};

const core = useCore();
const catalogStore = core.stores.catalog();

const slides: HeroSlide[] = [
  {
    id: 1,
    title: 'Каталог подарков с игровой механикой',
    subtitle: 'Соберите кейс, получите quote и запустите розыгрыш по прозрачной схеме 1/N.',
    cta: 'Собрать кейс',
    ctaLink: '/spin/compose',
    emoji: '🎁',
  },
  {
    id: 2,
    title: 'Только предсказуемый flow',
    subtitle: 'Цена и скидки фиксируются до списания. Конфликты товаров показываются прямо в UI.',
    cta: 'Открыть историю',
    ctaLink: '/profile/history',
    emoji: '📊',
  },
  {
    id: 3,
    title: 'Профиль и баланс отдельно',
    subtitle: 'Кошелек, роли и все действия пользователя доступны в отдельной странице профиля.',
    cta: 'Перейти в профиль',
    ctaLink: '/profile',
    emoji: '👤',
  },
];

const fallbackSlide: HeroSlide = {
  id: 0,
  title: 'Каталог и spin flow',
  subtitle: 'Соберите кейс и запустите розыгрыш по правилам MVP.',
  cta: 'Открыть крутку',
  ctaLink: '/spin/compose',
  emoji: '🎁',
};

const defaultCategories: CatalogCategory[] = [
  { id: 'all', name: 'Все', emoji: '🧺' },
  { id: 'tech', name: 'Техника', emoji: '📱' },
  { id: 'fashion', name: 'Одежда', emoji: '👕' },
  { id: 'home', name: 'Дом', emoji: '🏠' },
  { id: 'beauty', name: 'Красота', emoji: '✨' },
];

const currentSlide = ref(0);
const selectedCategory = ref('all');
const searchQuery = ref('');
const sortBy = ref<'popular' | 'price_asc' | 'price_desc' | 'title'>('popular');
const viewMode = ref<'grid' | 'list'>('grid');
const sliderPaused = ref(false);

let heroTimer: ReturnType<typeof setInterval> | null = null;

const slideCount = slides.length;
const activeSlide = computed<HeroSlide>(() => {
  if (slideCount === 0) {
    return fallbackSlide;
  }

  return slides[currentSlide.value] || slides[0] || fallbackSlide;
});
const allItems = computed(() => catalogStore.items);

const categories = computed<CatalogCategory[]>(() => {
  if (!allItems.value.length) {
    return defaultCategories;
  }

  // Build lightweight pseudo-categories from titles to mimic marketplace discovery UX.
  const has = (matcher: RegExp) => allItems.value.some((item: { title: string }) => matcher.test(item.title.toLowerCase()));
  const result: CatalogCategory[] = [{ id: 'all', name: 'Все', emoji: '🧺' }];

  if (has(/iphone|samsung|xiaomi|mac|ноут|смарт|науш|playstation|камера|электр/)) {
    result.push({ id: 'tech', name: 'Техника', emoji: '📱' });
  }
  if (has(/футбол|кросс|джинс|куртк|пальто|кед|плать|одеж/)) {
    result.push({ id: 'fashion', name: 'Одежда', emoji: '👕' });
  }
  if (has(/дом|кухн|кресл|диван|ламп|посуда|мебел|текстил/)) {
    result.push({ id: 'home', name: 'Дом', emoji: '🏠' });
  }
  if (has(/крем|уход|парф|космет|beauty|сыворот/)) {
    result.push({ id: 'beauty', name: 'Красота', emoji: '✨' });
  }

  return result.length > 1 ? result : defaultCategories;
});

const filteredItems = computed(() => {
  let result = [...allItems.value];

  if (searchQuery.value.trim()) {
    const query = searchQuery.value.trim().toLowerCase();
    result = result.filter((item) => item.title.toLowerCase().includes(query) || item.id.toLowerCase().includes(query));
  }

  if (selectedCategory.value !== 'all') {
    const map: Record<string, RegExp> = {
      tech: /iphone|samsung|xiaomi|mac|ноут|смарт|науш|playstation|камера|электр/,
      fashion: /футбол|кросс|джинс|куртк|пальто|кед|плать|одеж/,
      home: /дом|кухн|кресл|диван|ламп|посуда|мебел|текстил/,
      beauty: /крем|уход|парф|космет|beauty|сыворот/,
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
  } else if (sortBy.value === 'title') {
    result.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  }

  return result;
});

const hotDeals = computed(() => [...allItems.value].sort((a, b) => b.priceMinor - a.priceMinor).slice(0, 4));
const budgetPicks = computed(() => [...allItems.value].sort((a, b) => a.priceMinor - b.priceMinor).slice(0, 4));

function startHeroTimer() {
  if (slideCount <= 1 || sliderPaused.value) {
    return;
  }

  stopHeroTimer();
  heroTimer = setInterval(() => {
    setSlide(currentSlide.value + 1);
  }, 5000);
}

function stopHeroTimer() {
  if (heroTimer) {
    clearInterval(heroTimer);
    heroTimer = null;
  }
}

function setSlide(nextIndex: number) {
  if (slideCount === 0) {
    currentSlide.value = 0;
    return;
  }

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

function selectSlide(index: number) {
  setSlide(index);
  startHeroTimer();
}

function prevSlide() {
  setSlide(currentSlide.value - 1);
  startHeroTimer();
}

function nextSlide() {
  setSlide(currentSlide.value + 1);
  startHeroTimer();
}

onMounted(() => {
  if (!catalogStore.items.length && !catalogStore.loading) {
    void catalogStore.refresh();
  }
  startHeroTimer();
});

onBeforeUnmount(() => {
  stopHeroTimer();
});
</script>

<template>
  <main class="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6">
    <section
      class="surface-panel hero-panel relative overflow-hidden"
      @mouseenter="pauseSlider"
      @mouseleave="resumeSlider"
      @focusin="pauseSlider"
      @focusout="resumeSlider"
    >
      <Card class="border-0 bg-transparent shadow-none">
        <CardContent
          :key="activeSlide.id"
          class="hero-slide-enter hero-slide-frame grid gap-5 p-5 pb-12 sm:gap-6 sm:p-7 sm:pb-14 md:grid-cols-[1.2fr_0.8fr] md:p-8 md:pb-14"
        >
          <div class="flex min-h-0 flex-col justify-center gap-4">
            <Badge variant="secondary" class="w-fit uppercase tracking-wide">Каталог + spin flow</Badge>
            <CardTitle class="line-clamp-2 text-2xl leading-tight tracking-tight sm:text-3xl md:text-4xl">{{ activeSlide.title }}</CardTitle>
            <CardDescription class="line-clamp-3 max-w-2xl text-sm sm:text-base">{{ activeSlide.subtitle }}</CardDescription>
            <div class="flex flex-wrap gap-2">
              <Button as-child>
                <NuxtLink :to="activeSlide.ctaLink">
                  {{ activeSlide.cta }}
                  <ArrowRight class="size-4" />
                </NuxtLink>
              </Button>
              <Button as-child variant="outline">
                <NuxtLink to="/spin/compose">Открыть composer</NuxtLink>
              </Button>
            </div>
          </div>

          <div class="flex h-full min-h-36 items-center justify-center rounded-2xl border border-border/70 bg-muted/35 text-5xl sm:min-h-44 sm:text-6xl">
            {{ activeSlide.emoji }}
          </div>
        </CardContent>
      </Card>

      <div class="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2 sm:bottom-5">
        <button
          v-for="(slide, index) in slides"
          :key="slide.id"
          type="button"
          class="h-1.5 rounded-full transition-all hover:bg-primary/80"
          :class="index === currentSlide ? 'w-6 bg-primary' : 'w-2 bg-border'"
          :aria-label="`Слайд ${slide.id}`"
          @click="selectSlide(index)"
        />
      </div>

      <button
        type="button"
        class="absolute left-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/80 transition-colors hover:bg-background"
        aria-label="Предыдущий слайд"
        @click="prevSlide"
      >
        <ChevronLeft class="size-4" />
      </button>
      <button
        type="button"
        class="absolute right-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/80 transition-colors hover:bg-background"
        aria-label="Следующий слайд"
        @click="nextSlide"
      >
        <ChevronRight class="size-4" />
      </button>
    </section>

    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-2xl font-semibold">Категории</h2>
        <Button as-child variant="ghost" size="sm">
          <NuxtLink to="/spin/compose">Перейти к крутке</NuxtLink>
        </Button>
      </div>

      <div class="flex gap-2 overflow-x-auto pb-1">
        <button
          v-for="category in categories"
          :key="category.id"
          type="button"
          class="inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors"
          :class="selectedCategory === category.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-muted'"
          @click="selectedCategory = category.id"
        >
          <span>{{ category.emoji }}</span>
          <span>{{ category.name }}</span>
        </button>
      </div>
    </section>

    <section class="grid gap-4 lg:grid-cols-[1fr_auto_auto]">
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="searchQuery" class="pl-9" placeholder="Поиск по названию или артикулу" />
      </div>

      <div class="inline-flex rounded-lg border border-border">
        <button
          type="button"
          class="inline-flex h-9 items-center px-3 text-sm"
          :class="sortBy === 'popular' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'"
          @click="sortBy = 'popular'"
        >
          По умолчанию
        </button>
        <button
          type="button"
          class="inline-flex h-9 items-center px-3 text-sm"
          :class="sortBy === 'price_asc' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'"
          @click="sortBy = 'price_asc'"
        >
          Дешевле
        </button>
        <button
          type="button"
          class="inline-flex h-9 items-center px-3 text-sm"
          :class="sortBy === 'price_desc' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'"
          @click="sortBy = 'price_desc'"
        >
          Дороже
        </button>
      </div>

      <div class="inline-flex rounded-lg border border-border">
        <button
          type="button"
          class="inline-flex h-9 items-center gap-2 px-3 text-sm"
          :class="viewMode === 'grid' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'"
          @click="viewMode = 'grid'"
        >
          <SlidersHorizontal class="size-4" />
          Сетка
        </button>
        <button
          type="button"
          class="inline-flex h-9 items-center px-3 text-sm"
          :class="viewMode === 'list' ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'"
          @click="viewMode = 'list'"
        >
          Список
        </button>
      </div>
    </section>

    <section class="space-y-4">
      <div class="flex items-end justify-between">
        <h2 class="text-2xl font-semibold">Каталог</h2>
        <p class="text-sm text-muted-foreground">Найдено позиций: {{ filteredItems.length }}</p>
      </div>

      <div v-if="viewMode === 'grid'" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card v-for="item in filteredItems" :key="item.id" class="shop-card">
          <div class="mb-4 h-24 rounded-xl border border-border/60 bg-muted/40" />
          <CardTitle class="line-clamp-2 text-base">{{ item.title }}</CardTitle>
          <p class="text-sm text-muted-foreground">Артикул: {{ item.id }}</p>
          <div class="mt-3 flex items-center justify-between">
            <p class="text-lg font-semibold">{{ item.priceMinor }} ₽</p>
            <Button as-child variant="outline" size="sm">
              <NuxtLink to="/spin/compose">Добавить в кейс</NuxtLink>
            </Button>
          </div>
        </Card>
      </div>

      <div v-else class="space-y-3">
        <Card v-for="item in filteredItems" :key="item.id" class="surface-panel">
          <CardContent class="flex items-center justify-between gap-4 p-4">
            <div class="min-w-0 space-y-1">
              <p class="truncate text-base font-semibold">{{ item.title }}</p>
              <p class="text-sm text-muted-foreground">Артикул: {{ item.id }}</p>
            </div>
            <div class="flex items-center gap-3">
              <p class="whitespace-nowrap text-lg font-semibold">{{ item.priceMinor }} ₽</p>
              <Button as-child variant="outline" size="sm">
                <NuxtLink to="/spin/compose">В кейс</NuxtLink>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>

    <section class="grid gap-4 md:grid-cols-2">
      <Card class="surface-panel">
        <CardHeader>
          <div class="flex items-center gap-2">
            <Flame class="size-4 text-destructive" />
            <CardTitle class="text-lg">Дороже среднего</CardTitle>
          </div>
          <CardDescription>Товары с максимальной стоимостью для «тяжелых» кейсов.</CardDescription>
        </CardHeader>
        <CardContent class="space-y-3">
          <div v-for="item in hotDeals" :key="item.id" class="flex items-center justify-between rounded-lg border border-border/70 p-3">
            <p class="line-clamp-1 text-sm font-medium">{{ item.title }}</p>
            <p class="text-sm font-semibold">{{ item.priceMinor }} ₽</p>
          </div>
        </CardContent>
      </Card>

      <Card class="surface-panel">
        <CardHeader>
          <div class="flex items-center gap-2">
            <Star class="size-4 text-amber-500" />
            <CardTitle class="text-lg">Бюджетные позиции</CardTitle>
          </div>
          <CardDescription>Подходят для быстрых и безопасных тестовых спинов.</CardDescription>
        </CardHeader>
        <CardContent class="space-y-3">
          <div v-for="item in budgetPicks" :key="item.id" class="flex items-center justify-between rounded-lg border border-border/70 p-3">
            <p class="line-clamp-1 text-sm font-medium">{{ item.title }}</p>
            <p class="text-sm font-semibold">{{ item.priceMinor }} ₽</p>
          </div>
        </CardContent>
      </Card>
    </section>

    <section class="surface-panel rounded-2xl p-5 sm:p-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="space-y-1">
          <p class="text-sm text-muted-foreground">Концепция из ТЗ</p>
          <h3 class="text-xl font-semibold">Перед Spin всегда нужен quote</h3>
          <p class="max-w-2xl text-sm text-muted-foreground">Сервер фиксирует состав кейса и snapshot-цены, после чего запускается равновероятный выбор 1/N с записью в историю.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <Button as-child>
            <NuxtLink to="/spin/compose">Получить quote</NuxtLink>
          </Button>
          <Button as-child variant="outline">
            <NuxtLink to="/profile/history">История операций</NuxtLink>
          </Button>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped>
.hero-slide-frame {
  min-height: 18.5rem;
}

@media (min-width: 640px) {
  .hero-slide-frame {
    min-height: 20rem;
  }
}

.hero-slide-enter {
  animation: hero-slide-in 260ms ease-out;
}

@keyframes hero-slide-in {
  from {
    opacity: 0.75;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
