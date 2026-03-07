<script setup lang="ts">
import { Cherry, ExternalLink, Shield, Sparkles, Gift } from 'lucide-vue-next';
</script>

<template>
  <footer class="border-t border-border/50 bg-muted/30">
    <div class="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <!-- Brand Column -->
        <div class="space-y-4">
          <NuxtLink to="/" class="flex items-center gap-2.5">
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Cherry class="size-5" />
            </div>
            <span class="text-lg font-bold">SpinBerry</span>
          </NuxtLink>
          <p class="text-sm text-muted-foreground leading-relaxed">
            Fair prize draws with transparent 1/N probability. Every spin is recorded and verifiable.
          </p>
        </div>

        <!-- Quick Links -->
        <div class="space-y-4">
          <h3 class="text-sm font-semibold">Quick Links</h3>
          <nav class="flex flex-col gap-2 text-sm">
            <NuxtLink to="/" class="text-muted-foreground transition-colors hover:text-foreground">
              Browse Catalog
            </NuxtLink>
            <NuxtLink to="/spin/compose" class="text-muted-foreground transition-colors hover:text-foreground">
              Build a Case
            </NuxtLink>
            <NuxtLink to="/profile/history" class="text-muted-foreground transition-colors hover:text-foreground">
              Spin History
            </NuxtLink>
            <NuxtLink to="/gifts/redeem" class="text-muted-foreground transition-colors hover:text-foreground">
              Redeem Code
            </NuxtLink>
          </nav>
        </div>

        <!-- Features -->
        <div class="space-y-4">
          <h3 class="text-sm font-semibold">Features</h3>
          <ul class="space-y-2 text-sm text-muted-foreground">
            <li class="flex items-center gap-2">
              <Shield class="size-3.5 text-primary" />
              Provably fair odds
            </li>
            <li class="flex items-center gap-2">
              <Sparkles class="size-3.5 text-primary" />
              Instant results
            </li>
            <li class="flex items-center gap-2">
              <Gift class="size-3.5 text-primary" />
              Gift code support
            </li>
            <li class="flex items-center gap-2">
              <Cherry class="size-3.5 text-primary" />
              Berry wallet system
            </li>
          </ul>
        </div>

        <!-- Tech Stack -->
        <div class="space-y-4">
          <h3 class="text-sm font-semibold">Built With</h3>
          <div class="flex flex-wrap gap-2">
            <span class="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              Nuxt 3
            </span>
            <span class="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              Vue 3
            </span>
            <span class="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              Prisma
            </span>
            <span class="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              TailwindCSS
            </span>
            <span class="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              shadcn-vue
            </span>
          </div>
        </div>
      </div>

      <!-- Bottom Bar -->
      <div class="mt-8 flex flex-col items-center justify-between gap-4 border-t border-border/50 pt-6 sm:flex-row">
        <p class="text-xs text-muted-foreground">
          &copy; {{ new Date().getFullYear() }} SpinBerry. All rights reserved.
        </p>
        <p class="text-xs text-muted-foreground">
          Demo project for educational purposes.
        </p>
      </div>
    </div>
  </footer>
</template>
