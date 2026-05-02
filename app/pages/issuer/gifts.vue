<script setup lang="ts">
import IssueGiftWidget from '~~/app/widgets/gifts/ui/IssueGiftWidget.vue';

definePageMeta({
  middleware: ['seller'],
});
</script>

<template>
  <IssueGiftWidget />
</template>
