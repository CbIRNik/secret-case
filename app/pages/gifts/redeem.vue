<script setup lang="ts">
import RedeemGiftWidget from '~~/app/widgets/gifts/ui/RedeemGiftWidget.vue';

definePageMeta({
  middleware: ['auth'],
});
</script>

<template>
  <RedeemGiftWidget />
</template>
