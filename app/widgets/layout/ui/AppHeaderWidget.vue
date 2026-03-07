<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { Wallet, Menu, CircleUser } from 'lucide-vue-next';
import { appNavLinks } from '~~/app/shared/config/navigation';
import { Button } from '~/components/ui/button';
import { Avatar, AvatarFallback } from '~/components/ui/avatar';
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '~/components/ui/sheet';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '~/components/ui/dialog';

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

onMounted(() => {
  // Load session in background without blocking first paint.
  void sessionStore.ensureSessionLoaded();
});
</script>

<template>
  <header class="sticky top-0 z-40 w-full border-b border-border/50 bg-background/80 backdrop-blur-xl supports-backdrop-filter:bg-background/60">
    <div class="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
      
      <!-- Left: Logo & Desktop Nav -->
      <div class="flex items-center gap-6">
        <NuxtLink to="/" class="flex items-center gap-2 transition-opacity hover:opacity-80">
          <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 border border-primary/20 text-primary text-xs font-bold shadow-sm">SB</span>
          <span class="hidden font-semibold tracking-tight sm:inline-block">SpinBerry</span>
        </NuxtLink>

        <!-- Desktop Navigation -->
        <nav class="hidden md:flex items-center gap-1">
          <NuxtLink
            v-for="item in visibleNavLinks"
            :key="item.to"
            :to="item.to"
            class="px-3 py-1.5 text-sm font-medium transition-colors rounded-md hover:bg-accent/50 hover:text-accent-foreground"
            :class="route.path === item.to ? 'bg-accent/50 text-accent-foreground' : 'text-muted-foreground'"
          >
            {{ item.label }}
          </NuxtLink>
        </nav>
      </div>

      <!-- Right: Wallet & Auth/Profile -->
      <div class="flex items-center gap-2 sm:gap-3">
        
        <!-- Wallet Balance (Shown if authenticated) -->
        <div v-if="sessionStore.wallet" class="flex items-center gap-1.5 rounded-full border border-border/50 bg-background/50 px-2.5 py-1 text-xs font-medium sm:text-sm">
          <Wallet class="size-3.5 text-primary" />
          <span>{{ sessionStore.wallet.balanceBerries }}</span>
        </div>

        <ClientOnly>
          <template #fallback>
            <div class="h-8 w-8 rounded-full bg-muted animate-pulse"></div>
          </template>

          <template v-if="sessionStore.user">
            <!-- Profile Link -->
            <NuxtLink to="/profile" class="relative inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-accent/50 group shrink-0">
              <Avatar class="h-8 w-8 border border-border/50 shadow-sm cursor-pointer group-hover:opacity-80 transition-opacity">
                <AvatarFallback class="bg-primary/10 text-primary text-xs font-medium">
                  {{ sessionStore.user.id.charAt(0).toUpperCase() }}
                </AvatarFallback>
              </Avatar>
            </NuxtLink>
          </template>
          
          <template v-else>
            <!-- Login Dialog -->
            <Dialog>
              <DialogTrigger as-child>
                <Button variant="default" size="sm" class="h-8 shadow-sm">
                  <CircleUser class="mr-1.5 size-4" />
                  Войти
                </Button>
              </DialogTrigger>
              <DialogContent class="sm:max-w-100">
                <DialogHeader class="mb-2">
                  <DialogTitle>Авторизация</DialogTitle>
                  <DialogDescription>
                    Войдите, чтобы собрать кейс и начать крутку.
                  </DialogDescription>
                </DialogHeader>
                
                <div class="flex flex-col gap-3 py-4">
                  <Button as-child variant="outline" class="w-full justify-center">
                    <a data-testid="auth-login-google" href="/api/v1/auth/mock-login?provider=google">
                      Войти через Google
                    </a>
                  </Button>

                  <Button as-child variant="outline" class="w-full justify-center">
                    <a data-testid="auth-login-github" href="/api/v1/auth/mock-login?provider=github">
                      Войти через GitHub
                    </a>
                  </Button>

                  <Button as-child variant="secondary" class="w-full justify-center">
                    <a data-testid="auth-login-seller" href="/api/v1/auth/mock-login?provider=google&role=SELLER">
                      Войти как Seller (Mock)
                    </a>
                  </Button>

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
            <Button variant="ghost" size="icon" class="md:hidden h-8 w-8 shrink-0">
              <Menu class="size-4" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" class="w-70">
            <SheetHeader class="mb-6 border-b pb-4 text-left">
              <SheetTitle class="flex items-center gap-2">
                <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 border border-primary/20 text-primary text-xs font-bold">SB</span>
                SpinBerry
              </SheetTitle>
            </SheetHeader>
            <nav class="flex flex-col gap-2">
              <NuxtLink
                v-for="item in visibleNavLinks"
                :key="item.to"
                :to="item.to"
                class="px-4 py-2 text-sm font-medium rounded-lg transition-colors"
                :class="route.path === item.to ? 'bg-accent/50 text-accent-foreground' : 'text-muted-foreground hover:bg-accent/30 hover:text-foreground'"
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
