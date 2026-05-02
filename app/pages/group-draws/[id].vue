<script setup lang="ts">
import GroupDrawDetailWidget from '~~/app/widgets/group-draws/ui/GroupDrawDetailWidget.vue';

definePageMeta({
  middleware: ['auth'],
});
</script>

<template>
  <GroupDrawDetailWidget />
</template>
