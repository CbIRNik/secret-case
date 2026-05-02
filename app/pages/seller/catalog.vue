<script setup lang="ts">
import SellerCatalogWidget from '~~/app/widgets/catalog/ui/SellerCatalogWidget.vue';

definePageMeta({
  middleware: ['seller'],
});
</script>

<template>
  <SellerCatalogWidget />
</template>
