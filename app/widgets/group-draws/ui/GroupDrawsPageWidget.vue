<script setup lang="ts">
import GroupDrawCreateForm from "~~/app/features/group-draws/ui/GroupDrawCreateForm.vue";
import GroupDrawsList from "~~/app/features/group-draws/ui/GroupDrawsList.vue";
import { useGroupDrawsPage } from "~~/app/features/group-draws/model/useGroupDrawsPage";

const { canCreate, groupDrawStore, createDraw } = await useGroupDrawsPage();
</script>

<template>
  <main class="mx-auto max-w-4xl space-y-6 px-4 py-6">
    <header class="space-y-1">
      <h1 class="text-2xl font-semibold">Group Draws</h1>
      <p class="text-sm text-muted-foreground">
        Join shared draws and wait for scheduled finalization.
      </p>
      <p v-if="groupDrawStore.errorText" class="text-sm text-red-600">{{ groupDrawStore.errorText }}</p>
    </header>

    <GroupDrawCreateForm v-if="canCreate" @submit="createDraw" />
    <GroupDrawsList :items="groupDrawStore.items" :loading="groupDrawStore.loading" />
  </main>
</template>
