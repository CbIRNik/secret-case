<script setup lang="ts">
const links = [
  { to: '/admin/dashboard', label: 'Dashboard' },
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/anti-fraud', label: 'Anti-fraud' },
  { to: '/admin/config', label: 'Config' },
  { to: '/admin/audit', label: 'Audit' },
  { to: '/admin/experiments', label: 'AB Experiments' },
];

const route = useRoute();
</script>

<template>
  <div class="min-h-screen bg-muted/20">
    <div class="mx-auto grid min-h-screen max-w-7xl grid-cols-1 gap-4 p-4 md:grid-cols-[240px_1fr]">
      <aside class="rounded-xl border bg-background p-4">
        <div class="mb-4">
          <p class="text-xs uppercase tracking-wide text-muted-foreground">Admin panel</p>
          <h1 class="text-lg font-semibold">SpinBerry</h1>
        </div>

        <nav class="space-y-1">
          <NuxtLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            class="block rounded-md px-3 py-2 text-sm transition-colors"
            :class="route.path.startsWith(link.to) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>

        <div class="mt-6 border-t pt-4 text-sm">
          <NuxtLink to="/" class="text-muted-foreground hover:text-foreground">← Back to app</NuxtLink>
        </div>
      </aside>

      <section class="rounded-xl border bg-background p-4 md:p-6">
        <slot />
      </section>
    </div>
  </div>
</template>
