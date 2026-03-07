<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';

const core = useCore();
const moderationStore = core.stores.moderationCatalog();

definePageMeta({
  middleware: ['moderator'],
});

async function onToggle(item: { id: string; status?: 'ACTIVE' | 'BLOCKED' }) {
  if (item.status === 'BLOCKED') {
    await moderationStore.unblockProduct(item.id);
    return;
  }
  await moderationStore.blockProduct(item.id);
}

await callOnce('moderation-catalog-bootstrap', async () => {
  await moderationStore.refresh();
});
</script>

<template>
  <main class="mx-auto max-w-3xl p-6 space-y-6">
    <Card>
      <CardHeader>
        <CardTitle>Catalog moderation</CardTitle>
      </CardHeader>
      <CardContent class="space-y-3">
        <article
          v-for="item in moderationStore.items"
          :key="item.id"
          class="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="space-y-1">
            <p class="font-medium">{{ item.title }}</p>
            <p class="text-sm text-muted-foreground">{{ item.id }} | {{ item.priceMinor }}</p>
          </div>
          <div class="flex items-center gap-2">
            <Badge :variant="item.status === 'BLOCKED' ? 'destructive' : 'secondary'">
              {{ item.status ?? 'ACTIVE' }}
            </Badge>
            <Button
              :data-testid="`moderation-toggle-${item.id}`"
              variant="outline"
              size="sm"
              :disabled="moderationStore.busy"
              @click="onToggle(item)"
            >
              {{ item.status === 'BLOCKED' ? 'Unblock' : 'Block' }}
            </Button>
          </div>
        </article>
        <p v-if="moderationStore.errorText" class="text-sm text-destructive">{{ moderationStore.errorText }}</p>
      </CardContent>
    </Card>
  </main>
</template>
