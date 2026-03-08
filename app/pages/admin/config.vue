<script setup lang="ts">
definePageMeta({
  middleware: ['admin'],
  layout: 'admin',
});

const { data, pending, refresh } = await useAsyncData('admin-config', () => $fetch('/api/v1/admin/config'));
const config = ref<Record<string, unknown>>({});

watch(
  () => data.value?.config,
  (value) => {
    config.value = value ? { ...value } : {};
  },
  { immediate: true },
);

const saving = ref(false);

async function save() {
  saving.value = true;
  await $fetch('/api/v1/admin/config', {
    method: 'PATCH',
    body: {
      patch: config.value,
    },
  });
  saving.value = false;
  await refresh();
}

function resetKey(key: string) {
  return $fetch(`/api/v1/admin/config/${key}`, { method: 'DELETE' }).then(() => refresh());
}

const keys = computed(() => Object.keys(config.value));
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-2xl font-semibold">Configuration</h2>
        <p class="text-sm text-muted-foreground">Edit runtime-like app parameters.</p>
      </div>
      <button class="w-full rounded-md border px-3 py-2 text-sm sm:w-auto" :disabled="pending || saving" @click="save">Save</button>
    </div>

    <div class="space-y-3">
      <div v-for="key in keys" :key="key" class="rounded-lg border p-3">
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <label class="text-sm font-medium break-all">{{ key }}</label>
          <button class="text-xs text-muted-foreground underline" @click="resetKey(key)">Reset</button>
        </div>

        <input
          v-if="typeof config[key] === 'number'"
          v-model.number="config[key]"
          type="number"
          class="w-full rounded-md border px-3 py-2 text-sm"
        />

        <select
          v-else-if="typeof config[key] === 'boolean'"
          v-model="config[key]"
          class="w-full rounded-md border px-3 py-2 text-sm"
        >
          <option :value="true">true</option>
          <option :value="false">false</option>
        </select>

        <input
          v-else
          v-model="config[key]"
          type="text"
          class="w-full rounded-md border px-3 py-2 text-sm"
        />
      </div>
    </div>
  </div>
</template>
