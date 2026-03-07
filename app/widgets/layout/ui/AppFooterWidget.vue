<script setup lang="ts">
import { Cherry } from 'lucide-vue-next';
</script>

<template>
  <footer class="border-t border-border/50 bg-background/80">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-2">
        <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Cherry class="size-4" />
        </div>
        <div>
          <p class="text-sm font-medium">SpinBerry</p>
          <p class="text-xs text-muted-foreground">Fair prize draws with 1/N probability</p>
        </div>
      </div>
      
      <div class="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span>Quote - Hold - Commit - History</span>
        <span class="text-border hidden sm:inline">|</span>
        <span>Nuxt + Prisma + Better Auth</span>
      </div>
    </div>
  </footer>
</template>
