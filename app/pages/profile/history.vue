<script setup lang="ts">
import HistoryPageWidget from '~~/app/widgets/history/ui/HistoryPageWidget.vue';

definePageMeta({
  middleware: ['auth'],
});
</script>

<template>
  <HistoryPageWidget />
</template>
