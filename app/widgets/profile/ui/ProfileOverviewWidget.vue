<script setup lang="ts">
import ProfilePanel from "~~/app/features/session/ui/ProfilePanel.vue";
import { useProfileOverviewPage } from "~~/app/features/session/model/useProfileOverviewPage";

const {
  amount,
  sessionStore,
  startTopup,
  t,
} = await useProfileOverviewPage();
</script>

<template>
  <main data-testid="profile-overview-page" class="mx-auto min-h-screen w-full max-w-5xl px-4 py-6 sm:px-6">
    <div class="mb-5">
      <h1 class="text-lg font-semibold">{{ t("profile.overview.title") }}</h1>
    </div>

    <section class="surface-panel-elevated p-5 sm:p-6">
      <ProfilePanel
        v-if="sessionStore.user && sessionStore.wallet"
        :user="sessionStore.user"
        :wallet="sessionStore.wallet"
        :amount="amount"
        :topup-state="sessionStore.topupState"
        :topup-provider="sessionStore.topupProvider"
        :topup-error="sessionStore.topupError"
        @topup="startTopup"
        @update:amount="amount = $event"
      />
      <div v-else class="py-12 text-center text-muted-foreground">
        <p>{{ t("profile.overview.notSignedIn") }}</p>
      </div>
    </section>
  </main>
</template>
