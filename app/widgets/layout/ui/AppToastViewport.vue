<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'

const { toasts, dismissToast } = useAppToast()
</script>

<template>
  <section
    aria-live="polite"
    aria-atomic="true"
    class="fixed right-4 top-20 z-[100] flex w-[min(92vw,28rem)] flex-col gap-2"
  >
    <TransitionGroup name="toast-slide" tag="div" class="space-y-2">
      <Alert
        v-for="toast in toasts"
        :key="toast.id"
        :variant="toast.variant === 'destructive' ? 'destructive' : 'default'"
        class="relative pr-10 shadow-lg"
      >
        <AlertTitle>{{ toast.title }}</AlertTitle>
        <AlertDescription v-if="toast.description">{{ toast.description }}</AlertDescription>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          class="absolute right-1 top-1 h-7 w-7"
          :aria-label="$t('a11y.closeNotification')"
          @click="dismissToast(toast.id)"
        >
          <X class="size-4" />
        </Button>
      </Alert>
    </TransitionGroup>
  </section>
</template>
