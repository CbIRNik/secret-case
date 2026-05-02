<script setup lang="ts">
import {
  ArrowLeft,
  Shield,
  RefreshCw,
  Ban,
  CheckCircle2,
  Cherry,
  Package,
  GitCompareArrows,
  MessageSquareWarning,
  AlertCircle,
} from "lucide-vue-next";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "~/components/ui/tabs";
import { useModerationCatalogPage } from "~~/app/features/catalog/model/useModerationCatalogPage";

const {
  isHydrated,
  moderationStore,
  rejectReasonById,
  formatDualPriceMinor,
  onToggle,
  onApprove,
  onReject,
  updateRejectReason,
} = useModerationCatalogPage();
</script>

<template>
  <main class="min-h-screen pb-12" :data-hydrated="isHydrated ? 'true' : 'false'">
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button as-child variant="ghost" size="icon" class="h-8 w-8">
            <NuxtLink to="/">
              <ArrowLeft class="size-4" />
            </NuxtLink>
          </Button>
          <div>
            <h1 class="text-lg font-semibold">Catalog moderation</h1>
            <p class="text-xs text-muted-foreground">Review listings and seller change requests</p>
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

    <div class="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Card class="surface-panel">
        <CardHeader>
          <div class="flex items-center justify-between">
            <div>
              <CardTitle>Moderation queue</CardTitle>
              <CardDescription>Products and pending seller change requests</CardDescription>
            </div>
            <div class="flex items-center gap-2">
              <Badge variant="outline">{{ moderationStore.items.length }} products</Badge>
              <Badge variant="outline">{{ moderationStore.changeRequests.length }} requests</Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Alert v-if="moderationStore.errorText" variant="destructive" class="mb-4">
            <AlertCircle class="size-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{{ moderationStore.errorText }}</AlertDescription>
          </Alert>

          <Tabs default-value="products" class="space-y-4">
            <TabsList>
              <TabsTrigger value="products" class="gap-1.5">
                <Package class="size-4" />
                Products
              </TabsTrigger>
              <TabsTrigger value="changes" class="gap-1.5">
                <GitCompareArrows class="size-4" />
                Change requests
              </TabsTrigger>
            </TabsList>

            <TabsContent value="products" class="space-y-3">
              <div
                v-if="moderationStore.busy && moderationStore.items.length === 0"
                class="space-y-3"
              >
                <div class="h-20 animate-pulse rounded bg-muted" />
                <div class="h-20 animate-pulse rounded bg-muted" />
              </div>

              <div v-else-if="moderationStore.items.length === 0" class="py-8 text-center text-muted-foreground">
                <Package class="mx-auto mb-2 size-8" />
                <p>No products to moderate.</p>
              </div>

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
                      {{ formatDualPriceMinor(item.priceMinor) }}
                    </span>
                  </div>
                </div>

                <div class="flex items-center gap-3">
                  <Badge :variant="item.status === 'BLOCKED' ? 'destructive' : 'secondary'" class="gap-1">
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
            </TabsContent>

            <TabsContent value="changes" class="space-y-3">
              <div
                v-if="moderationStore.busy && moderationStore.changeRequests.length === 0"
                class="space-y-3"
              >
                <div class="h-24 animate-pulse rounded bg-muted" />
                <div class="h-24 animate-pulse rounded bg-muted" />
              </div>

              <div v-else-if="moderationStore.changeRequests.length === 0" class="py-8 text-center text-muted-foreground">
                <MessageSquareWarning class="mx-auto mb-2 size-8" />
                <p>No pending change requests.</p>
              </div>

              <article
                v-for="request in moderationStore.changeRequests"
                :key="request.id"
                class="space-y-3 rounded-lg border p-4"
              >
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p class="font-medium">Request {{ request.id }}</p>
                    <p class="text-xs text-muted-foreground">
                      Product {{ request.productId }} · Seller {{ request.sellerId }} · target version {{ request.requestedVersion }}
                    </p>
                  </div>
                  <Badge variant="secondary">{{ request.status }}</Badge>
                </div>

                <div class="grid gap-2 rounded-md bg-muted/40 p-3 text-sm">
                  <div v-if="request.diff.title" class="grid grid-cols-[64px_1fr_1fr] gap-2">
                    <span class="font-medium text-muted-foreground">Title</span>
                    <span class="rounded border bg-background px-2 py-1">{{ request.diff.title.from }}</span>
                    <span class="rounded border border-primary/40 bg-primary/5 px-2 py-1">{{ request.diff.title.to }}</span>
                  </div>
                  <div v-if="request.diff.priceMinor" class="grid grid-cols-[64px_1fr_1fr] gap-2">
                    <span class="font-medium text-muted-foreground">Price</span>
                    <span class="rounded border bg-background px-2 py-1">{{ request.diff.priceMinor.from }}</span>
                    <span class="rounded border border-primary/40 bg-primary/5 px-2 py-1">{{ request.diff.priceMinor.to }}</span>
                  </div>
                </div>

                <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <Input
                    :model-value="rejectReasonById[request.id] ?? ''"
                    :disabled="moderationStore.busy"
                    placeholder="Reject reason (optional)"
                    class="sm:max-w-sm"
                    @update:model-value="updateRejectReason(request.id, $event)"
                  />
                  <div class="flex items-center gap-2">
                    <Button
                      :data-testid="`change-request-approve-${request.id}`"
                      size="sm"
                      :disabled="moderationStore.busy"
                      @click="onApprove(request.id)"
                    >
                      Approve
                    </Button>
                    <Button
                      :data-testid="`change-request-reject-${request.id}`"
                      size="sm"
                      variant="destructive"
                      :disabled="moderationStore.busy"
                      @click="onReject(request.id)"
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </article>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  </main>
</template>
