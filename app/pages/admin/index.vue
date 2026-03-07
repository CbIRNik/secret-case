<script setup lang="ts">
definePageMeta({
  middleware: ['admin'],
  layout: 'admin',
});

await navigateTo('/admin/dashboard');
</script>

<template>
  <div class="py-8 text-sm text-muted-foreground">Redirecting...</div>
</template>
