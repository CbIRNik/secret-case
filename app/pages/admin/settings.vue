<script setup lang="ts">
definePageMeta({
  middleware: ['admin'],
});

await navigateTo('/admin/config', { redirectCode: 301 });
</script>

<template>
  <div class="min-h-screen p-8 text-sm text-muted-foreground">Redirecting to /admin/config…</div>
</template>
