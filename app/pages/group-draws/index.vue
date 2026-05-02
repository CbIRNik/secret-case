<script setup lang="ts">
import GroupDrawsPageWidget from '~~/app/widgets/group-draws/ui/GroupDrawsPageWidget.vue';

definePageMeta({
  middleware: ['auth'],
});
</script>

<template>
  <GroupDrawsPageWidget />
</template>
