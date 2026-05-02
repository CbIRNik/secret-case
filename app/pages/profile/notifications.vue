<script setup lang="ts">
import ProfileNotificationsWidget from '~~/app/widgets/profile/ui/ProfileNotificationsWidget.vue';

definePageMeta({
  middleware: ['auth'],
})
</script>

<template>
  <ProfileNotificationsWidget />
</template>
