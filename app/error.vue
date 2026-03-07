<script setup lang="ts">
const error = useError()

function retry() {
  clearError({ redirect: "/" })
}
</script>

<template>
  <NuxtLayout>
    <main class="mx-auto flex min-h-[50vh] max-w-xl flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 class="text-2xl font-semibold">Что-то пошло не так</h1>
      <p class="text-muted-foreground">
        Код: {{ error?.statusCode ?? 500 }}. Мы уже получили отчёт об ошибке.
      </p>
      <button class="rounded bg-primary px-4 py-2 text-primary-foreground" @click="retry">
        На главную
      </button>
    </main>
  </NuxtLayout>
</template>

