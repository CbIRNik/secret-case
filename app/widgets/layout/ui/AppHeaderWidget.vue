<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import {
  CircleUser,
  Cherry,
  LogOut,
  User,
  History,
  Settings,
  Languages,
  Bell,
  Sun,
  Moon,
  Monitor,
} from "lucide-vue-next";
import { appNavLinks } from "~~/app/shared/config/navigation";
import { Button } from "~/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "~/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import type { ThemeMode } from "~/composables/use-theme";
import {
  createAuthProvidersFallback,
  type AuthProviderId,
  type AuthProvidersResponse,
} from "~/features/session/model/auth-providers";
import { NOTIFICATIONS_DROPDOWN_PAGE_SIZE } from "~~/shared/config/notifications";

const core = useCore();
const sessionStore = core.stores.session();
const notificationsStore = core.stores.notifications();
const spinStore = core.stores.spinComposer();
const route = useRoute();
const router = useRouter();
const { t, te, locale, setLocale, availableLocales } = useI18n();
const { mode: themeMode, setMode: setThemeMode } = useTheme();
const { getTitle: getNotificationTitle, getBody: getNotificationBody } =
  useNotificationCopy();
const { formatBerries } = usePriceDisplay();
const { pushToast } = useAppToast();
useRealtimeUiEvents();
const runtimeConfig = useRuntimeConfig();
const authProvidersFallback = createAuthProvidersFallback(
  runtimeConfig.public.authProvider,
);
const { data: authProviders } = useFetch<AuthProvidersResponse>(
  "/api/v1/auth/providers",
  {
    default: () => authProvidersFallback,
  },
);

const visibleNavLinks = computed(() => {
  const roles = sessionStore.user?.roles ?? [];

  return appNavLinks.filter((item) => {
    if (item.requiresAuth && !sessionStore.isAuthenticated) {
      return false;
    }

    if (!item.roles || item.roles.length === 0) {
      return true;
    }

    return roles.some((role: string) =>
      item.roles?.includes(role as "BUYER" | "SELLER" | "MODERATOR" | "ADMIN"),
    );
  });
});

const userInitials = computed(() => {
  if (!sessionStore.user) return "";
  const name =
    sessionStore.user.name || sessionStore.user.email || sessionStore.user.id;
  return name.slice(0, 2).toUpperCase();
});

const unreadNotificationItems = computed(
  () => notificationsStore.unreadPreviewItems,
);
const unreadNotifications = computed(() => notificationsStore.unreadCount);
const spinSelectedCount = computed(() => spinStore.selectedCount);
const isClientMounted = ref(false);
const hasNotifications = computed(
  () => unreadNotificationItems.value.length > 0,
);
const notificationBadgeMode = computed<"none" | "count" | "dot">(() => {
  if (unreadNotifications.value === 0) return "none";
  return unreadNotifications.value <= 999 ? "count" : "dot";
});
const walletBalanceLabel = computed(() =>
  sessionStore.wallet ? formatBerries(sessionStore.wallet.balanceBerries, 2, 0) : "",
);
const authMode = computed(
  () => authProviders.value?.mode ?? authProvidersFallback.mode,
);
const enabledProviderIds = computed(() => {
  const providers = authProviders.value?.providers ?? [];
  return new Set(
    providers
      .filter((provider) => provider.enabled)
      .map((provider) => provider.id),
  );
});

function capitalizeLabel(value: string) {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function isProviderEnabled(providerId: AuthProviderId) {
  return enabledProviderIds.value.has(providerId);
}

function appendReturnTo(href: string) {
  const returnTo = route.fullPath || "/";
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}returnTo=${encodeURIComponent(returnTo)}`;
}

function getProviderHref(providerId: AuthProviderId) {
  if (authMode.value === "better-auth") {
    return appendReturnTo(`/api/auth/sign-in/social?provider=${providerId}`);
  }
  return appendReturnTo(`/api/v1/auth/mock-login?provider=${providerId}`);
}

const localeOptions = computed(() => {
  return availableLocales
    .map((code) => ({
      code,
      label: capitalizeLabel(
        new Intl.DisplayNames([code], { type: "language" }).of(code) ??
          code.toUpperCase(),
      ),
    }))
    .sort((left, right) => left.label.localeCompare(right.label, locale.value));
});
const currentLocaleLabel = computed(() => {
  const current = localeOptions.value.find(
    (option) => option.code === locale.value,
  );
  return current?.label ?? locale.value.toUpperCase();
});
const themeOptions: Array<{
  value: ThemeMode;
  labelKey: string;
  icon: typeof Sun;
}> = [
  { value: "light", labelKey: "header.theme.light", icon: Sun },
  { value: "dark", labelKey: "header.theme.dark", icon: Moon },
  { value: "system", labelKey: "header.theme.system", icon: Monitor },
];
const fallbackThemeOption = themeOptions.find(
  (option) => option.value === "system",
)!;
const currentThemeOption = computed(
  () =>
    themeOptions.find((option) => option.value === themeMode.value) ??
    fallbackThemeOption,
);

function updateLocale(nextLocale: unknown) {
  if (
    typeof nextLocale !== "string" ||
    nextLocale === locale.value ||
    !availableLocales.some((code) => code === nextLocale)
  )
    return;
  if (import.meta.client) {
    window.localStorage.setItem("spinberry-locale", nextLocale);
  }
  void setLocale(nextLocale as typeof locale.value);
}

function updateThemeMode(nextMode: unknown) {
  if (typeof nextMode !== "string") return;
  if (nextMode !== "light" && nextMode !== "dark" && nextMode !== "system")
    return;
  setThemeMode(nextMode);
}

async function handleLogout() {
  if (sessionStore.logoutLoading) return;

  await sessionStore.logout();

  if (route.path !== "/") {
    await router.push("/");
  }
}

async function handleNotificationClick(item: { id: string; read: boolean }) {
  if (item.read) {
    return;
  }

  try {
    await notificationsStore.markRead(item.id);
  } catch (error) {
    const errorKey = notificationsStore.errorText ?? (error as Error).message;
    pushToast({
      title: t("toast.requestFailed"),
      description: te(errorKey)
        ? t(errorKey)
        : t("notifications.errors.generic"),
      variant: "destructive",
    });
  }
}

onMounted(() => {
  isClientMounted.value = true;
  void notificationsStore.refresh({
    unreadOnly: true,
    page: 1,
    pageSize: NOTIFICATIONS_DROPDOWN_PAGE_SIZE,
    updateItems: false,
  });
});
</script>

<template>
  <header
    class="sticky top-0 z-40 w-full border-b border-border/40 bg-background/90 backdrop-blur-xl supports-backdrop-filter:bg-background/70"
    data-testid="app-header"
  >
    <div
      class="mx-auto grid h-16 w-full max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 sm:gap-3 sm:px-6 md:grid-cols-[auto_minmax(0,1fr)_auto]"
    >
      <div class="flex min-w-0 items-center">
        <NuxtLink
          to="/"
          class="group flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-90"
          data-testid="header-logo-link"
        >
          <div
            class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105"
          >
            <Cherry class="size-5" />
          </div>
          <div class="hidden sm:block">
            <span class="text-lg font-bold tracking-tight">{{
              t("common.appName")
            }}</span>
            <span class="ml-1.5 text-xs font-medium text-muted-foreground">{{
              t("common.beta")
            }}</span>
          </div>
        </NuxtLink>
      </div>

      <nav
        class="hidden min-w-0 items-center justify-end gap-1.5 md:flex"
        aria-label="Main navigation"
        data-testid="header-nav"
      >
        <NuxtLink
          v-for="item in visibleNavLinks"
          :key="item.to"
          :to="item.to"
          class="relative whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors"
          :class="[
            route.path === item.to
              ? 'bg-primary/8 text-primary'
              : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
          ]"
          :aria-current="route.path === item.to ? 'page' : undefined"
        >
          <span class="inline-flex items-center gap-1.5">
            <span>{{ t(item.labelKey) }}</span>
            <span
              v-if="
                item.to === '/spin/compose' &&
                isClientMounted &&
                spinSelectedCount > 0
              "
              data-testid="header-nav-spin-count"
              class="inline-flex min-w-5 items-center justify-center rounded-full bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-primary"
            >
              {{ spinSelectedCount }}
            </span>
          </span>
          <span
            v-if="route.path === item.to"
            class="absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-primary"
          />
        </NuxtLink>
      </nav>

      <div
        class="flex min-w-0 items-center justify-end gap-1.5 sm:gap-2 md:gap-2.5"
        data-testid="header-controls"
      >
        <DropdownMenu :modal="false">
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              class="h-9 w-9 justify-center px-0 lg:w-auto lg:justify-start lg:gap-2 lg:px-2.5"
              :aria-label="
                t('header.language.current', { locale: currentLocaleLabel })
              "
              data-testid="header-locale-control"
            >
              <Languages class="size-4" />
              <span class="hidden truncate text-xs font-medium lg:inline">{{
                currentLocaleLabel
              }}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-44">
            <DropdownMenuLabel>{{
              t("header.language.label")
            }}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              :model-value="locale"
              @update:model-value="updateLocale"
            >
              <DropdownMenuRadioItem
                v-for="option in localeOptions"
                :key="option.code"
                :value="option.code"
              >
                {{ option.label }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu :modal="false">
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              class="h-9 w-9 justify-center px-0 lg:w-auto lg:justify-start lg:gap-2 lg:px-2.5"
              :aria-label="
                t('header.theme.current', {
                  theme: t(currentThemeOption.labelKey),
                })
              "
              data-testid="header-theme-control"
            >
              <component :is="currentThemeOption.icon" class="size-4" />
              <span class="hidden truncate text-xs font-medium lg:inline">{{
                t(currentThemeOption.labelKey)
              }}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-44">
            <DropdownMenuLabel>{{ t("header.theme.label") }}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              :model-value="themeMode"
              @update:model-value="updateThemeMode"
            >
              <DropdownMenuRadioItem
                v-for="option in themeOptions"
                :key="option.value"
                :value="option.value"
              >
                {{ t(option.labelKey) }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu v-if="sessionStore.user" :modal="false">
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              size="icon"
              class="relative h-9 w-9"
              :aria-label="t('header.notifications.ariaLabel')"
              data-testid="notifications-bell"
            >
              <Bell class="size-4" />
              <span
                v-if="notificationBadgeMode === 'count'"
                data-testid="notifications-badge-count"
                class="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground"
              >
                {{ unreadNotifications }}
              </span>
              <span
                v-else-if="notificationBadgeMode === 'dot'"
                data-testid="notifications-badge-dot"
                class="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-80 p-0">
            <DropdownMenuLabel class="px-3 py-2.5">
              <div class="min-w-0">
                <p class="text-sm font-medium">
                  {{ t("header.notifications.title") }}
                </p>
                <p class="mt-0.5 text-xs text-muted-foreground">
                  {{
                    t("header.notifications.unreadCount", {
                      count: unreadNotifications,
                    })
                  }}
                </p>
                <p class="mt-1 text-xs text-muted-foreground">
                  <span data-testid="notifications-actions-on-page-hint">
                    {{ t("header.notifications.actionsOnPage") }}
                  </span>
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div
              v-if="hasNotifications"
              class="max-h-80 overflow-y-auto"
              data-testid="notifications-list"
            >
              <button
                v-for="item in unreadNotificationItems"
                :key="item.id"
                type="button"
                class="flex w-full items-start gap-3 px-3 py-2 text-left transition-colors hover:bg-accent/60"
                :data-testid="`notification-item-${item.id}`"
                @click="void handleNotificationClick(item)"
              >
                <div
                  class="h-2 w-2 self-center rounded-full"
                  :class="item.read ? 'bg-muted' : 'bg-primary'"
                />
                <div class="flex min-w-0 flex-1 flex-col">
                  <p class="truncate text-sm font-medium">
                    {{ getNotificationTitle(item) }}
                  </p>
                  <p class="line-clamp-2 text-xs text-muted-foreground">
                    {{ getNotificationBody(item) }}
                  </p>
                </div>
              </button>
            </div>
            <div
              v-else
              class="p-3 text-sm text-muted-foreground"
              data-testid="notifications-empty"
            >
              {{ t("header.notifications.empty") }}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <NuxtLink
          v-if="sessionStore.wallet"
          to="/profile"
          class="wallet-balance group px-2.5 sm:px-3"
          data-testid="header-wallet-balance"
        >
          <Cherry class="size-4 transition-transform group-hover:scale-110" />
          <span
            data-testid="header-wallet-balance-value"
            class="hidden tabular-nums sm:inline"
            >{{ walletBalanceLabel }}</span
          >
        </NuxtLink>

        <ClientOnly>
          <template #fallback>
            <div class="h-9 w-9 animate-pulse rounded-full bg-muted" />
          </template>

          <template v-if="sessionStore.user">
            <DropdownMenu :modal="false">
              <DropdownMenuTrigger as-child>
                <Button
                  variant="ghost"
                  size="icon"
                  class="relative h-9 w-9 rounded-full"
                  :aria-label="t('nav.profile')"
                  data-testid="profile-menu-trigger"
                >
                  <Avatar class="h-9 w-9 border-2 border-primary/20">
                    <AvatarImage
                      v-if="sessionStore.user.image"
                      :src="sessionStore.user.image"
                      :alt="sessionStore.user.name"
                    />
                    <AvatarFallback
                      class="bg-primary/10 text-xs font-semibold text-primary"
                    >
                      {{ userInitials }}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                class="w-56"
                data-testid="profile-menu-content"
              >
                <DropdownMenuLabel class="font-normal">
                  <div class="flex flex-col space-y-1">
                    <p class="text-sm font-medium">
                      {{ sessionStore.user.name || t("header.userFallback") }}
                    </p>
                    <p class="text-xs text-muted-foreground">
                      {{ sessionStore.user.email }}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem as-child>
                  <NuxtLink to="/profile" class="flex items-center gap-2">
                    <User class="size-4" />
                    <span>{{ t("nav.profile") }}</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuItem as-child>
                  <NuxtLink
                    to="/profile/history"
                    class="flex items-center gap-2"
                  >
                    <History class="size-4" />
                    <span>{{ t("nav.spinHistory") }}</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuItem as-child>
                  <NuxtLink
                    to="/profile/notifications"
                    class="flex items-center gap-2"
                  >
                    <Bell class="size-4" />
                    <span>{{ t("nav.notifications") }}</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuItem
                  v-if="sessionStore.user.roles?.includes('ADMIN')"
                  as-child
                >
                  <NuxtLink
                    to="/admin/dashboard"
                    class="flex items-center gap-2"
                  >
                    <Settings class="size-4" />
                    <span>{{ t("nav.adminSettings") }}</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  class="flex items-center gap-2 text-destructive"
                  :disabled="sessionStore.logoutLoading"
                  @select.prevent="handleLogout"
                >
                  <LogOut class="size-4" />
                  <span>{{ t("nav.logout") }}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </template>

          <template v-else>
            <Dialog>
              <DialogTrigger as-child>
                <Button
                  data-testid="auth-open-login"
                  class="h-9 gap-2 shadow-sm"
                >
                  <CircleUser class="size-4" />
                  <span class="hidden sm:inline">{{ t("nav.signIn") }}</span>
                </Button>
              </DialogTrigger>
              <DialogContent class="sm:max-w-md">
                <DialogHeader class="text-center sm:text-left">
                  <div
                    class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground sm:mx-0"
                  >
                    <Cherry class="size-6" />
                  </div>
                  <DialogTitle class="text-xl">{{
                    t("header.auth.welcomeTitle")
                  }}</DialogTitle>
                  <DialogDescription>
                    {{ t("header.auth.welcomeDescription") }}
                  </DialogDescription>
                </DialogHeader>

                <div class="flex flex-col gap-3 py-6">
                  <Button
                    v-if="isProviderEnabled('google')"
                    as-child
                    variant="outline"
                    size="lg"
                    class="w-full justify-center gap-3"
                  >
                    <a
                      data-testid="auth-login-google"
                      :href="getProviderHref('google')"
                    >
                      {{
                        t("header.auth.continueWith", { provider: "Google" })
                      }}
                    </a>
                  </Button>

                  <Button
                    v-if="isProviderEnabled('github')"
                    as-child
                    variant="outline"
                    size="lg"
                    class="w-full justify-center gap-3"
                  >
                    <a
                      data-testid="auth-login-github"
                      :href="getProviderHref('github')"
                    >
                      {{
                        t("header.auth.continueWith", { provider: "GitHub" })
                      }}
                    </a>
                  </Button>

                  <Button
                    v-if="isProviderEnabled('yandex')"
                    as-child
                    variant="outline"
                    size="lg"
                    class="w-full justify-center gap-3"
                  >
                    <a
                      data-testid="auth-login-yandex"
                      :href="getProviderHref('yandex')"
                    >
                      {{
                        t("header.auth.continueWith", { provider: "Yandex" })
                      }}
                    </a>
                  </Button>

                  <Button
                    v-if="isProviderEnabled('telegram')"
                    as-child
                    variant="outline"
                    size="lg"
                    class="w-full justify-center gap-3"
                  >
                    <a
                      data-testid="auth-login-telegram"
                      :href="getProviderHref('telegram')"
                    >
                      {{
                        t("header.auth.continueWith", { provider: "Telegram" })
                      }}
                    </a>
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </template>
        </ClientOnly>
      </div>
    </div>
  </header>
</template>
