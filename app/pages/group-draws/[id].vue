<script setup lang="ts">
import GroupDrawJoinForm from '~~/app/features/group-draws/ui/GroupDrawJoinForm.vue';

definePageMeta({
  middleware: ['auth'],
});

const route = useRoute();
const core = useCore();
const groupDrawStore = core.stores.groupDraws();
const sessionStore = core.stores.session();

const drawId = computed(() => String(route.params.id ?? ''));
const isAdmin = computed(() => sessionStore.user?.roles.includes('ADMIN') ?? false);

const canJoin = computed(() => {
  const status = groupDrawStore.current?.status;
  return status === 'OPEN' || status === 'EXTENDED';
});

await callOnce(`group-draw-${drawId.value}`, async () => {
  await groupDrawStore.loadById(drawId.value);
});

async function join() {
  await groupDrawStore.join(drawId.value);
}

async function finalizeNow() {
  await groupDrawStore.finalize(drawId.value);
}
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-6 px-4 py-6">
    <NuxtLink to="/group-draws" class="text-sm text-muted-foreground hover:underline">← Back to draws</NuxtLink>

    <section v-if="groupDrawStore.current" class="space-y-3 rounded-lg border p-4" data-testid="group-draw-detail">
      <h1 class="text-2xl font-semibold">{{ groupDrawStore.current.title }}</h1>
      <p class="text-sm text-muted-foreground">
        Status: {{ groupDrawStore.current.status }} · Entries: {{ groupDrawStore.current.entries.length }} /
        {{ groupDrawStore.current.maxParticipants ?? "∞" }} · Min: {{ groupDrawStore.current.minParticipants }}
      </p>
      <p class="text-sm text-muted-foreground">
        Scheduled at: {{ groupDrawStore.current.scheduledAt ?? "—" }}
      </p>

      <GroupDrawJoinForm :can-join="canJoin" :joining="groupDrawStore.joining" @join="join" />
      <button
        v-if="isAdmin"
        class="rounded border px-3 py-2 text-sm"
        data-testid="group-draw-finalize"
        @click="finalizeNow"
      >
        Finalize now
      </button>

      <h2 class="pt-2 text-sm font-semibold">Items</h2>
      <ul class="space-y-1 text-sm">
        <li v-for="item in groupDrawStore.current.items" :key="item.id">
          {{ item.product?.title ?? item.productId }} — {{ item.snapshotPriceMinor / 100 }} ₽
        </li>
      </ul>

      <h2 class="pt-2 text-sm font-semibold">Entries</h2>
      <ul class="space-y-1 text-sm">
        <li v-for="entry in groupDrawStore.current.entries" :key="entry.id">
          {{ entry.userId }} <span v-if="entry.spinId">→ spin: {{ entry.spinId }}</span>
        </li>
      </ul>
    </section>
  </main>
</template>
