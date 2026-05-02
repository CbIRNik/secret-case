<script setup lang="ts">
import { buildAdminPanelUrl } from '~~/app/features/admin/model/admin-panel';

definePageMeta({ middleware: 'admin' });

const allowed = new Set(['/integrations', '/service-control']);
const route = useRoute();
const panel = route.params.panel;
const panelPath = Array.isArray(panel) && panel.length > 0 ? `/${panel.join('/')}` : '/integrations';

await navigateTo(buildAdminPanelUrl(allowed.has(panelPath) ? panelPath : '/integrations'), {
  external: true,
  redirectCode: 302,
});
</script>

<template>
  <div class="py-8 text-sm text-muted-foreground">Redirecting to the admin panel…</div>
</template>
