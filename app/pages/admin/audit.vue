<script setup lang="ts">
definePageMeta({
  middleware: ['admin'],
  layout: 'admin',
});

const filters = reactive({
  action: '',
  entity: '',
  search: '',
});

const { data, pending, refresh } = await useAsyncData(
  'admin-audit',
  () => $fetch('/api/v1/admin/audit', { query: filters }),
  { watch: [() => filters.action, () => filters.entity, () => filters.search] },
);

const logs = computed(() => data.value?.items ?? []);
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-2xl font-semibold">Audit log</h2>
        <p class="text-sm text-muted-foreground">Filter admin actions by action type/entity.</p>
      </div>
      <button class="w-full rounded-md border px-3 py-2 text-sm sm:w-auto" :disabled="pending" @click="() => refresh()">Refresh</button>
    </div>

    <div class="grid gap-3 md:grid-cols-3">
      <input v-model="filters.search" class="rounded-md border px-3 py-2 text-sm" placeholder="Search" />
      <input v-model="filters.action" class="rounded-md border px-3 py-2 text-sm" placeholder="Action (e.g. CONFIG_UPDATED)" />
      <input v-model="filters.entity" class="rounded-md border px-3 py-2 text-sm" placeholder="Entity (e.g. USER)" />
    </div>

    <div class="overflow-x-auto rounded-lg border">
      <table class="w-full min-w-[760px] text-sm">
        <thead>
          <tr class="bg-muted/50 text-left">
            <th class="px-4 py-2">Time</th>
            <th class="px-4 py-2">Actor</th>
            <th class="px-4 py-2">Action</th>
            <th class="px-4 py-2">Entity</th>
            <th class="px-4 py-2">Details</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="log in logs" :key="log.id" class="border-t align-top">
            <td class="px-4 py-2">{{ new Date(log.createdAt).toLocaleString() }}</td>
            <td class="px-4 py-2">{{ log.actorUserId }}</td>
            <td class="px-4 py-2">{{ log.action }}</td>
            <td class="px-4 py-2">{{ log.entity }} / {{ log.entityId }}</td>
            <td class="max-w-[420px] px-4 py-2 text-xs text-muted-foreground break-all whitespace-pre-wrap">{{ JSON.stringify(log.details || {}, null, 2) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
