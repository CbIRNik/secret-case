<script setup lang="ts">
import ModerationCatalogWidget from '~~/app/widgets/catalog/ui/ModerationCatalogWidget.vue';

definePageMeta({
  middleware: ['moderator'],
});
</script>

<template>
  <ModerationCatalogWidget />
</template>
