<script setup lang="ts">
import { buildAdminPanelUrl } from '~~/app/features/admin/model/admin-panel';

definePageMeta({ middleware: 'admin' });

await navigateTo(buildAdminPanelUrl('/service-control'), {
  external: true,
  redirectCode: 302,
});
</script>

<template>
  <div class="min-h-screen p-8 text-sm text-muted-foreground">Redirecting to service control…</div>
</template>
