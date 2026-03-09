<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{
  items?: string[];
}>();

const tipIndex = ref(0);
let tipRotateInterval: ReturnType<typeof setInterval> | null = null;

const visibleTip = computed(() => {
  const tips = props.items ?? [];
  if (tips.length === 0) {
    return "";
  }

  return tips[tipIndex.value] ?? tips[0] ?? "";
});

function rotateTip() {
  const tipsCount = props.items?.length ?? 0;
  if (tipsCount <= 1) {
    return;
  }

  tipIndex.value = (tipIndex.value + 1) % tipsCount;
}

onMounted(() => {
  const tipsCount = props.items?.length ?? 0;
  if (tipsCount > 0) {
    tipIndex.value = Math.floor(Math.random() * tipsCount);
  }

  if (tipsCount > 1 && import.meta.client) {
    tipRotateInterval = setInterval(() => {
      rotateTip();
    }, 7000);
  }
});

onBeforeUnmount(() => {
  if (tipRotateInterval) {
    clearInterval(tipRotateInterval);
    tipRotateInterval = null;
  }
});
</script>

<template>
  <button
    v-if="visibleTip"
    type="button"
    class="grid min-h-20 w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 text-left transition-colors hover:bg-primary/10"
    data-testid="spin-tip-panel"
    @click="rotateTip"
  >
    <span class="text-xs font-semibold uppercase tracking-wide text-primary/80">
      TIP
    </span>
    <Transition name="tip-bounce" mode="out-in">
      <span :key="visibleTip" class="min-w-0 truncate text-sm text-foreground">
        {{ visibleTip }}
      </span>
    </Transition>
  </button>
</template>

<style scoped>
.tip-bounce-enter-active {
  animation: tip-bounce-in 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.tip-bounce-leave-active {
  animation: tip-bounce-out 140ms ease-in;
}

.tip-bounce-enter-from,
.tip-bounce-leave-to {
  opacity: 0;
}

@keyframes tip-bounce-in {
  0% {
    transform: translateY(2px) scale(0.985);
    opacity: 0;
  }

  60% {
    transform: translateY(-2px) scale(1.01);
    opacity: 1;
  }

  100% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
}

@keyframes tip-bounce-out {
  0% {
    transform: translateY(0) scale(1);
    opacity: 1;
  }

  100% {
    transform: translateY(1px) scale(0.99);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tip-bounce-enter-active,
  .tip-bounce-leave-active {
    animation-duration: 1ms;
  }
}
</style>
