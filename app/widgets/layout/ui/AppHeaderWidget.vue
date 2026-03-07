<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { Wallet, Menu, CircleUser, Cherry, LogOut, User, History, Settings } from 'lucide-vue-next';
import { appNavLinks } from '~~/app/shared/config/navigation';
import { Button } from '~/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from '~/components/ui/sheet';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '~/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';

const core = useCore();
const sessionStore = core.stores.session();
const route = useRoute();

const visibleNavLinks = computed(() => {
  const roles = sessionStore.user?.roles ?? [];

  return appNavLinks.filter((item) => {
    if (item.requiresAuth && !sessionStore.isAuthenticated) {
      return false;
    }

    if (!item.roles || item.roles.length === 0) {
      return true;
    }

    return roles.some((role: string) => item.roles?.includes(role as 'BUYER' | 'SELLER' | 'MODERATOR' | 'ADMIN'));
  });
});

const userInitials = computed(() => {
  if (!sessionStore.user) return '';
  const name = sessionStore.user.name || sessionStore.user.email || sessionStore.user.id;
  return name.slice(0, 2).toUpperCase();
});

onMounted(() => {
  void sessionStore.ensureSessionLoaded();
});
</script>

<template>
  <header class="sticky top-0 z-40 w-full border-b border-border/40 bg-background/90 backdrop-blur-xl supports-backdrop-filter:bg-background/70">
    <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
      
      <!-- Left: Logo & Desktop Nav -->
      <div class="flex items-center gap-8">
        <NuxtLink to="/" class="group flex items-center gap-2.5 transition-opacity hover:opacity-90">
          <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
            <Cherry class="size-5" />
          </div>
          <div class="hidden sm:block">
            <span class="text-lg font-bold tracking-tight">SpinBerry</span>
            <span class="ml-1.5 text-xs font-medium text-muted-foreground">beta</span>
          </div>
        </NuxtLink>

        <!-- Desktop Navigation -->
        <nav class="hidden items-center gap-1 md:flex">
          <NuxtLink
            v-for="item in visibleNavLinks"
            :key="item.to"
            :to="item.to"
            class="relative px-3 py-2 text-sm font-medium transition-colors rounded-lg"
            :class="[
              route.path === item.to 
                ? 'text-primary bg-primary/8' 
                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
            ]"
          >
            {{ item.label }}
            <span 
              v-if="route.path === item.to" 
              class="absolute bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-primary"
            />
          </NuxtLink>
        </nav>
      </div>

      <!-- Right: Wallet & Auth/Profile -->
      <div class="flex items-center gap-3">
        
        <!-- Wallet Balance (Shown if authenticated) -->
        <NuxtLink 
          v-if="sessionStore.wallet" 
          to="/profile"
          class="wallet-balance group"
        >
          <Cherry class="size-4 transition-transform group-hover:scale-110" />
          <span class="tabular-nums">{{ sessionStore.wallet.balanceBerries.toLocaleString() }}</span>
        </NuxtLink>

        <ClientOnly>
          <template #fallback>
            <div class="h-9 w-9 rounded-full bg-muted animate-pulse" />
          </template>

          <template v-if="sessionStore.user">
            <!-- User Dropdown -->
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button variant="ghost" size="icon" class="relative h-9 w-9 rounded-full">
                  <Avatar class="h-9 w-9 border-2 border-primary/20">
                    <AvatarImage v-if="sessionStore.user.image" :src="sessionStore.user.image" :alt="sessionStore.user.name" />
                    <AvatarFallback class="bg-primary/10 text-primary text-xs font-semibold">
                      {{ userInitials }}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" class="w-56">
                <DropdownMenuLabel class="font-normal">
                  <div class="flex flex-col space-y-1">
                    <p class="text-sm font-medium">{{ sessionStore.user.name || 'User' }}</p>
                    <p class="text-xs text-muted-foreground">{{ sessionStore.user.email }}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem as-child>
                  <NuxtLink to="/profile" class="flex items-center gap-2">
                    <User class="size-4" />
                    <span>Profile</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuItem as-child>
                  <NuxtLink to="/profile/history" class="flex items-center gap-2">
                    <History class="size-4" />
                    <span>Spin History</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuItem 
                  v-if="sessionStore.user.roles?.includes('ADMIN')" 
                  as-child
                >
                  <NuxtLink to="/admin/settings" class="flex items-center gap-2">
                    <Settings class="size-4" />
                    <span>Admin Settings</span>
                  </NuxtLink>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem as-child>
                  <a href="/api/auth/sign-out" class="flex items-center gap-2 text-destructive">
                    <LogOut class="size-4" />
                    <span>Log out</span>
                  </a>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </template>
          
          <template v-else>
            <!-- Login Dialog -->
            <Dialog>
              <DialogTrigger as-child>
                <Button class="h-9 gap-2 shadow-sm">
                  <CircleUser class="size-4" />
                  <span class="hidden sm:inline">Sign In</span>
                </Button>
              </DialogTrigger>
              <DialogContent class="sm:max-w-md">
                <DialogHeader class="text-center sm:text-left">
                  <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground sm:mx-0">
                    <Cherry class="size-6" />
                  </div>
                  <DialogTitle class="text-xl">Welcome to SpinBerry</DialogTitle>
                  <DialogDescription>
                    Sign in to build cases, spin for prizes, and manage your berry wallet.
                  </DialogDescription>
                </DialogHeader>
                
                <div class="flex flex-col gap-3 py-6">
                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-google" href="/api/v1/auth/mock-login?provider=google">
                      <svg class="size-5" viewBox="0 0 24 24">
                        <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                      </svg>
                      Continue with Google
                    </a>
                  </Button>

                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-github" href="/api/v1/auth/mock-login?provider=github">
                      <svg class="size-5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
                      </svg>
                      Continue with GitHub
                    </a>
                  </Button>

                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-yandex" href="/api/v1/auth/mock-login?provider=yandex">
                      Continue with Yandex
                    </a>
                  </Button>

                  <Button as-child variant="outline" size="lg" class="w-full justify-center gap-3">
                    <a data-testid="auth-login-telegram" href="/api/v1/auth/mock-login?provider=telegram">
                      Continue with Telegram
                    </a>
                  </Button>

                  <div class="relative my-2">
                    <div class="absolute inset-0 flex items-center">
                      <span class="w-full border-t" />
                    </div>
                    <div class="relative flex justify-center text-xs uppercase">
                      <span class="bg-background px-2 text-muted-foreground">Demo accounts</span>
                    </div>
                  </div>

                  <div class="grid grid-cols-2 gap-2">
                    <Button as-child variant="secondary" size="sm">
                      <a data-testid="auth-login-seller" href="/api/v1/auth/mock-login?provider=google&role=SELLER">
                        Seller Demo
                      </a>
                    </Button>
                    <Button as-child variant="secondary" size="sm">
                      <a href="/api/v1/auth/mock-login?provider=google&role=ADMIN">
                        Admin Demo
                      </a>
                    </Button>
                  </div>

                  <p v-if="sessionStore.authError" class="text-sm text-destructive font-medium text-center mt-2">
                    {{ sessionStore.authError }}
                  </p>
                </div>
              </DialogContent>
            </Dialog>
          </template>
        </ClientOnly>

        <!-- Mobile Navigation Sheet (Hamburger) -->
        <Sheet>
          <SheetTrigger as-child>
            <Button variant="ghost" size="icon" class="h-9 w-9 md:hidden">
              <Menu class="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" class="w-72">
            <SheetHeader class="border-b pb-4 text-left">
              <SheetTitle class="flex items-center gap-2.5">
                <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Cherry class="size-5" />
                </div>
                <span class="text-lg font-bold">SpinBerry</span>
              </SheetTitle>
            </SheetHeader>
            <nav class="mt-6 flex flex-col gap-1">
              <NuxtLink
                v-for="item in visibleNavLinks"
                :key="item.to"
                :to="item.to"
                class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
                :class="route.path === item.to ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'"
              >
                {{ item.label }}
              </NuxtLink>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  </header>
</template>
