<script setup lang="ts">
definePageMeta({ middleware: ['admin'], layout: 'admin' });

type SignalRow = {
  id: string;
  userId: string;
  action: string;
  allowed: boolean;
  reason: string;
  riskScore: number;
  signals: Array<{ code: string; severity: string; score: number }>;
  ipAddress?: string | null;
  country?: string | null;
  createdAt: string;
  user?: {
    email: string | null;
    name: string | null;
    status: string;
    blockedAt: string | null;
  } | null;
};

type SignalsResponse = {
  recent: SignalRow[];
  manualReview: SignalRow[];
  thresholds: {
    manualReview: number;
    reject: number;
    autoBlock: number;
  };
};

const { data, pending, refresh } = await useFetch<SignalsResponse>('/api/v1/admin/anti-fraud/signals', {
  default: () => ({
    recent: [],
    manualReview: [],
    thresholds: {
      manualReview: 60,
      reject: 80,
      autoBlock: 90,
    },
  }),
});
</script>

<template>
  <div>
    <div class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-lg font-semibold">Anti-fraud signals</h1>
        <p class="text-sm text-muted-foreground">Risk feed and manual review queue.</p>
      </div>
      <button class="w-full rounded border px-3 py-1 text-sm sm:w-auto" @click="() => refresh()">Refresh</button>
    </div>

    <div v-if="pending">Loading...</div>
    <template v-else>
      <section class="mb-6">
        <h2 class="mb-2 text-sm font-semibold">Manual review queue ({{ data.manualReview.length }})</h2>
        <div class="overflow-x-auto rounded border">
          <table class="w-full min-w-[760px] table-auto text-xs">
            <thead>
              <tr class="text-left">
                <th class="p-2">Time</th>
                <th class="p-2">User</th>
                <th class="p-2">Action</th>
                <th class="p-2">Risk</th>
                <th class="p-2">Reason</th>
                <th class="p-2">Signals</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.manualReview" :key="`${row.id}-manual`" class="border-t">
                <td class="p-2">{{ new Date(row.createdAt).toLocaleString() }}</td>
                <td class="p-2 break-all">{{ row.user?.email ?? row.userId }}</td>
                <td class="p-2">{{ row.action }}</td>
                <td class="p-2 font-medium">{{ row.riskScore }}</td>
                <td class="p-2 break-words">{{ row.reason }}</td>
                <td class="p-2 break-words">{{ row.signals.map((signal) => signal.code).join(', ') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 class="mb-2 text-sm font-semibold">Recent decisions ({{ data.recent.length }})</h2>
        <div class="overflow-x-auto rounded border">
          <table class="w-full min-w-[760px] table-auto text-xs">
            <thead>
              <tr class="text-left">
                <th class="p-2">Time</th>
                <th class="p-2">User</th>
                <th class="p-2">Action</th>
                <th class="p-2">Allowed</th>
                <th class="p-2">Risk</th>
                <th class="p-2">Geo/IP</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.recent" :key="row.id" class="border-t">
                <td class="p-2">{{ new Date(row.createdAt).toLocaleString() }}</td>
                <td class="p-2 break-all">{{ row.user?.email ?? row.userId }}</td>
                <td class="p-2">{{ row.action }}</td>
                <td class="p-2" :class="row.allowed ? 'text-emerald-600' : 'text-red-600'">
                  {{ row.allowed ? 'allow' : 'reject' }}
                </td>
                <td class="p-2">{{ row.riskScore }}</td>
                <td class="p-2 break-all">{{ row.country ?? '—' }} / {{ row.ipAddress ?? '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>
