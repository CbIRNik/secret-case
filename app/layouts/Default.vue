<script setup lang="ts">
import AppBottomNavWidget from '~~/app/widgets/layout/ui/AppBottomNavWidget.vue'
import AppFooterWidget from '~~/app/widgets/layout/ui/AppFooterWidget.vue'
import AppHeaderWidget from '~~/app/widgets/layout/ui/AppHeaderWidget.vue'
</script>

<template>
  <div class="app-shell min-h-screen pb-16 md:pb-0">
    <AppHeaderWidget />
    <div id="app-content">
      <slot />
    </div>
    <AppFooterWidget />
    <AppBottomNavWidget />
  </div>
</template>
