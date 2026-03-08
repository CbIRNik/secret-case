<script setup lang="ts">
definePageMeta({
  middleware: ['admin'],
  layout: 'admin',
});

type ExperimentRow = {
  id: string;
  key: string;
  name: string;
  description?: string;
  flagKey: string;
  trafficBp: number;
  status: 'DRAFT' | 'RUNNING' | 'PAUSED' | 'CLOSED';
  variants: Array<{ name: string; value: string | number | boolean; weightBp: number; isControl: boolean }>;
};

const filters = reactive({
  search: '',
  status: '',
});

const { data, pending, refresh } = await useAsyncData(
  'admin-experiments',
  () => $fetch('/api/v1/admin/experiments', { query: filters }),
  { watch: [() => filters.search, () => filters.status] },
);

const experiments = computed<ExperimentRow[]>(() => data.value?.items ?? []);
const selectedExperimentId = ref('');
const report = ref<any | null>(null);

const form = reactive({
  key: '',
  name: '',
  description: '',
  flagKey: '',
  trafficBp: 10000,
  controlValue: 'default',
  treatmentValue: 'variant',
});

async function createNew() {
  await $fetch('/api/v1/admin/experiments', {
    method: 'POST',
    body: {
      key: form.key,
      name: form.name,
      description: form.description,
      flagKey: form.flagKey,
      trafficBp: form.trafficBp,
      variants: [
        { name: 'control', value: form.controlValue, weightBp: 5000, isControl: true },
        { name: 'treatment', value: form.treatmentValue, weightBp: 5000, isControl: false },
      ],
    },
  });

  Object.assign(form, {
    key: '',
    name: '',
    description: '',
    flagKey: '',
    trafficBp: 10000,
    controlValue: 'default',
    treatmentValue: 'variant',
  });

  await refresh();
}

async function runAction(id: string, action: 'start' | 'pause' | 'resume' | 'close') {
  await $fetch(`/api/v1/admin/experiments/${id}/action`, {
    method: 'POST',
    body: { action },
  });
  await refresh();

  if (selectedExperimentId.value === id) {
    await loadReport(id);
  }
}

async function loadReport(id: string) {
  selectedExperimentId.value = id;
  report.value = await $fetch(`/api/v1/admin/experiments/${id}/report`);
}
</script>

<template>
  <div class="space-y-6">
    <div>
      <h2 class="text-2xl font-semibold">AB experiments</h2>
      <p class="text-sm text-muted-foreground">Create and control experiments (start/pause/resume/close).</p>
    </div>

    <section class="rounded-lg border p-4">
      <h3 class="mb-3 font-medium">Create experiment</h3>
      <div class="grid gap-2 md:grid-cols-2">
        <input v-model="form.key" class="rounded-md border px-3 py-2 text-sm" placeholder="experiment key" />
        <input v-model="form.name" class="rounded-md border px-3 py-2 text-sm" placeholder="name" />
        <input v-model="form.flagKey" class="rounded-md border px-3 py-2 text-sm" placeholder="flag key" />
        <input v-model.number="form.trafficBp" type="number" class="rounded-md border px-3 py-2 text-sm" placeholder="traffic bp" />
        <input v-model="form.controlValue" class="rounded-md border px-3 py-2 text-sm" placeholder="control value" />
        <input v-model="form.treatmentValue" class="rounded-md border px-3 py-2 text-sm" placeholder="treatment value" />
      </div>
      <textarea v-model="form.description" class="mt-2 w-full rounded-md border px-3 py-2 text-sm" rows="2" placeholder="description" />
      <button class="mt-3 w-full rounded-md border px-3 py-2 text-sm sm:w-auto" @click="createNew">Create</button>
    </section>

    <section class="space-y-3">
      <div class="grid gap-3 md:grid-cols-2">
        <input v-model="filters.search" class="rounded-md border px-3 py-2 text-sm" placeholder="Search by key/name/flag" />
        <select v-model="filters.status" class="rounded-md border px-3 py-2 text-sm">
          <option value="">All statuses</option>
          <option value="DRAFT">DRAFT</option>
          <option value="RUNNING">RUNNING</option>
          <option value="PAUSED">PAUSED</option>
          <option value="CLOSED">CLOSED</option>
        </select>
      </div>

      <div class="overflow-x-auto rounded-lg border">
        <table class="w-full min-w-[760px] text-sm">
          <thead>
            <tr class="bg-muted/50 text-left">
              <th class="px-4 py-2">Key</th>
              <th class="px-4 py-2">Flag</th>
              <th class="px-4 py-2">Status</th>
              <th class="px-4 py-2">Actions</th>
              <th class="px-4 py-2">Report</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="exp in experiments" :key="exp.id" class="border-t">
              <td class="px-4 py-2">
                <div class="font-medium">{{ exp.name }}</div>
                <div class="text-xs text-muted-foreground">{{ exp.key }}</div>
              </td>
              <td class="px-4 py-2">{{ exp.flagKey }}</td>
              <td class="px-4 py-2">{{ exp.status }}</td>
              <td class="px-4 py-2">
                <div class="flex flex-wrap gap-1">
                  <button class="rounded border px-2 py-1 text-xs" :disabled="pending" @click="runAction(exp.id, 'start')">Start</button>
                  <button class="rounded border px-2 py-1 text-xs" :disabled="pending" @click="runAction(exp.id, 'pause')">Pause</button>
                  <button class="rounded border px-2 py-1 text-xs" :disabled="pending" @click="runAction(exp.id, 'resume')">Resume</button>
                  <button class="rounded border px-2 py-1 text-xs" :disabled="pending" @click="runAction(exp.id, 'close')">Close</button>
                </div>
              </td>
              <td class="px-4 py-2">
                <button class="rounded-md border px-2 py-1 text-xs" @click="loadReport(exp.id)">Open report</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="report" class="rounded-lg border p-4">
      <h3 class="mb-2 font-medium">Experiment report ({{ report.status }})</h3>
      <p class="mb-3 text-xs text-muted-foreground">Generated at: {{ new Date(report.generatedAt).toLocaleString() }}</p>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] text-sm">
          <thead>
            <tr class="bg-muted/50 text-left">
              <th class="px-4 py-2">Variant</th>
              <th class="px-4 py-2">Users</th>
              <th class="px-4 py-2">Conversion</th>
              <th class="px-4 py-2">Avg revenue</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="variant in report.variants" :key="variant.name" class="border-t">
              <td class="px-4 py-2">{{ variant.name }} <span v-if="variant.isControl" class="text-xs text-muted-foreground">(control)</span></td>
              <td class="px-4 py-2">{{ variant.users }}</td>
              <td class="px-4 py-2">{{ (variant.conversionRate * 100).toFixed(2) }}%</td>
              <td class="px-4 py-2">{{ variant.avgRevenueBerries }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
