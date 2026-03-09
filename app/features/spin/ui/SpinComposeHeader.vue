<script setup lang="ts">
import { ArrowLeft, Cherry } from "lucide-vue-next";
import { Button } from "~/components/ui/button";

defineProps<{
  badgeLabel: string;
  subtitle: string;
  title: string;
}>();

const emit = defineEmits<{
  back: [];
}>();
</script>

<template>
  <div
    class="border-b bg-background/80 backdrop-blur-sm"
    data-testid="spin-compose-secondary-header"
  >
    <div
      class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6"
    >
      <div class="flex min-w-0 items-center gap-3 sm:gap-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="h-9 w-9 shrink-0"
          @click="emit('back')"
        >
          <ArrowLeft class="size-4" />
        </Button>

        <div class="min-w-0">
          <h1 class="truncate text-lg font-semibold">{{ title }}</h1>
          <p
            class="hidden max-w-[42rem] truncate text-xs text-muted-foreground sm:block"
          >
            {{ subtitle }}
          </p>
        </div>
      </div>

      <div class="berry-badge hidden min-w-[8.5rem] shrink-0 justify-center sm:inline-flex">
        <Cherry class="size-4" />
        <span class="truncate">{{ badgeLabel }}</span>
      </div>
    </div>
  </div>
</template>
