<script setup lang="ts">
import HistoryDetailPageWidget from '~~/app/widgets/history/ui/HistoryDetailPageWidget.vue';

definePageMeta({
  middleware: ['auth'],
});
</script>

<template>
  <HistoryDetailPageWidget />
</template>
