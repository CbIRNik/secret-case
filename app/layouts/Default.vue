<script setup lang="ts">
import AppFooterWidget from '~~/app/widgets/layout/ui/AppFooterWidget.vue';
import AppHeaderWidget from '~~/app/widgets/layout/ui/AppHeaderWidget.vue';
</script>

<template>
  <div class="app-shell min-h-screen">
    <AppHeaderWidget />
    <slot />
    <AppFooterWidget />
  </div>
</template>
