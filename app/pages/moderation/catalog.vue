<script setup lang="ts">
import { ArrowLeft, Shield, RefreshCw, Ban, CheckCircle2, Cherry, Package } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Badge } from '~/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { AlertCircle } from 'lucide-vue-next';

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
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button as-child variant="ghost" size="icon" class="h-8 w-8">
            <NuxtLink to="/">
              <ArrowLeft class="size-4" />
            </NuxtLink>
          </Button>
          <div>
            <h1 class="text-lg font-semibold">Catalog Moderation</h1>
            <p class="text-xs text-muted-foreground">Review and manage product listings</p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <Badge variant="secondary" class="gap-1">
            <Shield class="size-3" />
            Moderator
          </Badge>
          <Button 
            variant="ghost" 
            size="sm" 
            class="gap-2"
            :disabled="moderationStore.busy"
            @click="moderationStore.refresh"
          >
            <RefreshCw :class="['size-4', moderationStore.busy && 'animate-spin']" />
            Refresh
          </Button>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Card class="surface-panel">
        <CardHeader>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <Package class="size-5 text-muted-foreground" />
              <CardTitle>All Products</CardTitle>
            </div>
            <Badge variant="outline">{{ moderationStore.items.length }} items</Badge>
          </div>
          <CardDescription>Block or unblock products from the catalog</CardDescription>
        </CardHeader>
        <CardContent>
          <Alert v-if="moderationStore.errorText" variant="destructive" class="mb-4">
            <AlertCircle class="size-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{{ moderationStore.errorText }}</AlertDescription>
          </Alert>

          <div v-if="moderationStore.items.length === 0" class="py-8 text-center text-muted-foreground">
            <Package class="mx-auto mb-2 size-8" />
            <p>No products to moderate.</p>
          </div>

          <div v-else class="space-y-3">
            <article
              v-for="item in moderationStore.items"
              :key="item.id"
              class="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
              :class="item.status === 'BLOCKED' ? 'border-destructive/30 bg-destructive/5' : ''"
            >
              <div class="min-w-0 space-y-1">
                <p class="font-medium" :class="item.status === 'BLOCKED' ? 'line-through text-muted-foreground' : ''">
                  {{ item.title }}
                </p>
                <div class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span class="font-mono text-xs">{{ item.id }}</span>
                  <span class="text-border">|</span>
                  <span class="flex items-center gap-1">
                    <Cherry class="size-3.5 text-primary" />
                    {{ (item.priceMinor / 100).toLocaleString() }} RUB
                  </span>
                </div>
              </div>

              <div class="flex items-center gap-3">
                <Badge 
                  :variant="item.status === 'BLOCKED' ? 'destructive' : 'secondary'"
                  class="gap-1"
                >
                  <Ban v-if="item.status === 'BLOCKED'" class="size-3" />
                  <CheckCircle2 v-else class="size-3" />
                  {{ item.status ?? 'ACTIVE' }}
                </Badge>
                
                <Button
                  :data-testid="`moderation-toggle-${item.id}`"
                  :variant="item.status === 'BLOCKED' ? 'default' : 'destructive'"
                  size="sm"
                  :disabled="moderationStore.busy"
                  @click="onToggle(item)"
                >
                  {{ item.status === 'BLOCKED' ? 'Unblock' : 'Block' }}
                </Button>
              </div>
            </article>
          </div>
        </CardContent>
      </Card>
    </div>
  </main>
</template>
