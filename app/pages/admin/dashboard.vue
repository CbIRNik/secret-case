<script setup lang="ts">
definePageMeta({
  middleware: ['admin'],
  layout: 'admin',
});

const { data, refresh, pending } = await useAsyncData('admin-dashboard', () => $fetch('/api/v1/admin/dashboard'));
const { formatBerries } = usePriceDisplay();

const stats = computed(() => data.value ?? {
  totalUsers: 0,
  activeUsers: 0,
  blockedUsers: 0,
  spinsToday: 0,
  revenueTodayBerries: 0,
  walletBalanceBerries: 0,
  walletHoldBerries: 0,
  last7Days: [],
});
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-2xl font-semibold">Dashboard</h2>
        <p class="text-sm text-muted-foreground">KPI overview for platform health</p>
      </div>
      <button class="w-full rounded-md border px-3 py-2 text-sm sm:w-auto" :disabled="pending" @click="refresh()">Refresh</button>
    </div>

    <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-lg border p-4">
        <p class="text-xs text-muted-foreground">Spins today</p>
        <p class="text-2xl font-semibold">{{ stats.spinsToday }}</p>
      </article>
      <article class="rounded-lg border p-4">
        <p class="text-xs text-muted-foreground">Revenue today (berries)</p>
        <p class="text-2xl font-semibold">{{ formatBerries(stats.revenueTodayBerries, 2, 0) }}</p>
      </article>
      <article class="rounded-lg border p-4">
        <p class="text-xs text-muted-foreground">Active users</p>
        <p class="text-2xl font-semibold">{{ stats.activeUsers }}</p>
      </article>
      <article class="rounded-lg border p-4">
        <p class="text-xs text-muted-foreground">Wallet balance / hold</p>
        <p class="text-2xl font-semibold break-words">
          {{ formatBerries(stats.walletBalanceBerries, 2, 0) }} / {{ formatBerries(stats.walletHoldBerries, 2, 0) }}
        </p>
      </article>
    </div>

    <div class="rounded-lg border">
      <div class="border-b px-4 py-3">
        <h3 class="font-medium">Last 7 days</h3>
      </div>
      <div class="overflow-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="bg-muted/50 text-left">
              <th class="px-4 py-2 font-medium">Date</th>
              <th class="px-4 py-2 font-medium">Spins</th>
              <th class="px-4 py-2 font-medium">Revenue (berries)</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="day in stats.last7Days" :key="day.date" class="border-t">
              <td class="px-4 py-2">{{ day.date }}</td>
              <td class="px-4 py-2">{{ day.spins }}</td>
              <td class="px-4 py-2">{{ formatBerries(day.revenueBerries, 2, 0) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
