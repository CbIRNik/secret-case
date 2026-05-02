<script setup lang="ts">
import GroupDrawJoinForm from "~~/app/features/group-draws/ui/GroupDrawJoinForm.vue";
import { useGroupDrawDetailPage } from "~~/app/features/group-draws/model/useGroupDrawDetailPage";

const { currentDraw, isAdmin, canJoin, groupDrawStore, join, finalizeNow } =
  await useGroupDrawDetailPage();
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-6 px-4 py-6">
    <NuxtLink to="/group-draws" class="text-sm text-muted-foreground hover:underline">← Back to draws</NuxtLink>

    <section v-if="currentDraw" class="space-y-3 rounded-lg border p-4" data-testid="group-draw-detail">
      <h1 class="text-2xl font-semibold">{{ currentDraw.title }}</h1>
      <p class="text-sm text-muted-foreground">
        Status: {{ currentDraw.status }} · Entries: {{ currentDraw.entries.length }} /
        {{ currentDraw.maxParticipants ?? "∞" }} · Min: {{ currentDraw.minParticipants }}
      </p>
      <p class="text-sm text-muted-foreground">
        Scheduled at: {{ currentDraw.scheduledAt ?? "—" }}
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
        <li v-for="item in currentDraw.items" :key="item.id">
          {{ item.product?.title ?? item.productId }} — {{ item.snapshotPriceMinor / 100 }} ₽
        </li>
      </ul>

      <h2 class="pt-2 text-sm font-semibold">Entries</h2>
      <ul class="space-y-1 text-sm">
        <li v-for="entry in currentDraw.entries" :key="entry.id">
          {{ entry.userId }} <span v-if="entry.spinId">→ spin: {{ entry.spinId }}</span>
        </li>
      </ul>
    </section>
  </main>
</template>
