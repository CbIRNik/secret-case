<script setup lang="ts">
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';

const core = useCore();
const sessionStore = core.stores.session();
const moderationStore = core.stores.moderationCatalog();

const accessReady = ref(false);

const canAccess = computed(() => {
  const roles = sessionStore.user?.roles ?? [];
  return roles.includes('MODERATOR') || roles.includes('ADMIN');
});

async function onToggle(item: { id: string; status?: 'ACTIVE' | 'BLOCKED' }) {
  if (item.status === 'BLOCKED') {
    await moderationStore.unblockProduct(item.id);
    return;
  }
  await moderationStore.blockProduct(item.id);
}

onMounted(async () => {
  const authenticated = await sessionStore.refreshMe();
  if (!authenticated || !canAccess.value) {
    await navigateTo('/');
    return;
  }

  await moderationStore.refresh();
  accessReady.value = true;
});
</script>

<template>
  <main v-if="accessReady" class="mx-auto max-w-3xl p-6 space-y-6">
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
  <main v-else class="mx-auto max-w-3xl p-6">
    <p>Loading...</p>
  </main>
</template>
