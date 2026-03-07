<script setup lang="ts">
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { AlertCircle, Cherry, Clock, Copy, Gift, Loader2, Users } from 'lucide-vue-next';

defineProps<{
  maxUses: number;
  discountBerries: number;
  ttlHours: number;
  creating: boolean;
  errorText: string | null;
  createdCode: string | null;
  createdDiscount: number | null;
}>();

const emit = defineEmits<{
  submit: [];
  'update:maxUses': [value: number];
  'update:discountBerries': [value: number];
  'update:ttlHours': [value: number];
}>();

const copied = ref(false);

async function copyCode(code: string) {
  await navigator.clipboard.writeText(code);
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 2000);
}
</script>

<template>
  <div class="space-y-6">
    <!-- Form Fields -->
    <div class="grid gap-4 sm:grid-cols-3">
      <div class="space-y-2">
        <Label for="maxUses" class="flex items-center gap-1.5">
          <Users class="size-3.5" />
          Max Uses
        </Label>
        <Input
          id="maxUses"
          data-testid="gift-max-uses"
          type="number"
          min="1"
          :value="maxUses"
          @input="emit('update:maxUses', Number(($event.target as HTMLInputElement).value))"
        />
        <p class="text-xs text-muted-foreground">How many times code can be used</p>
      </div>

      <div class="space-y-2">
        <Label for="discountBerries" class="flex items-center gap-1.5">
          <Cherry class="size-3.5" />
          Discount (Berries)
        </Label>
        <Input
          id="discountBerries"
          data-testid="gift-discount"
          type="number"
          min="1"
          :value="discountBerries"
          @input="emit('update:discountBerries', Number(($event.target as HTMLInputElement).value))"
        />
        <p class="text-xs text-muted-foreground">Berry discount on spin</p>
      </div>

      <div class="space-y-2">
        <Label for="ttlHours" class="flex items-center gap-1.5">
          <Clock class="size-3.5" />
          TTL (Hours)
        </Label>
        <Input
          id="ttlHours"
          data-testid="gift-ttl"
          type="number"
          min="0"
          :value="ttlHours"
          @input="emit('update:ttlHours', Number(($event.target as HTMLInputElement).value))"
        />
        <p class="text-xs text-muted-foreground">0 = no expiration</p>
      </div>
    </div>

    <!-- Create Button -->
    <Button 
      type="button" 
      data-testid="gift-create" 
      :disabled="creating" 
      class="gap-2"
      @click="emit('submit')"
    >
      <Loader2 v-if="creating" class="size-4 animate-spin" />
      <Gift v-else class="size-4" />
      {{ creating ? 'Creating...' : 'Create Gift Code' }}
    </Button>

    <!-- Error -->
    <Alert v-if="errorText" variant="destructive">
      <AlertCircle class="size-4" />
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>{{ errorText }}</AlertDescription>
    </Alert>

    <!-- Success Result -->
    <div 
      v-if="createdCode" 
      class="overflow-hidden rounded-xl border-2 border-success bg-success/5"
    >
      <div class="bg-success/10 px-4 py-3">
        <p class="text-sm font-medium text-success">Gift Code Created Successfully!</p>
      </div>
      <div class="p-4 space-y-3">
        <div class="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
          <code data-testid="gift-created-code" class="font-mono text-lg font-semibold">
            {{ createdCode }}
          </code>
          <Button 
            variant="ghost" 
            size="sm" 
            class="gap-1.5"
            @click="copyCode(createdCode!)"
          >
            <Copy class="size-4" />
            {{ copied ? 'Copied!' : 'Copy' }}
          </Button>
        </div>
        <div class="flex items-center gap-2 text-sm">
          <Cherry class="size-4 text-primary" />
          <span data-testid="gift-created-discount" class="font-medium">{{ createdDiscount }} berries</span>
          <span class="text-muted-foreground">discount</span>
        </div>
      </div>
    </div>
  </div>
</template>
