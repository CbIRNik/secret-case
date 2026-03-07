<script setup lang="ts">
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { AlertCircle, Cherry, Loader2, PartyPopper, Ticket } from 'lucide-vue-next';

defineProps<{
  code: string;
  redeeming: boolean;
  errorText: string | null;
  redeemedCode: string | null;
  redeemedDiscount: number | null;
}>();

const emit = defineEmits<{
  submit: [];
  'update:code': [value: string];
}>();
</script>

<template>
  <div class="space-y-6">
    <!-- Code Input -->
    <div class="space-y-2">
      <Label for="giftCode" class="flex items-center gap-1.5">
        <Ticket class="size-3.5" />
        Gift Code
      </Label>
      <div class="flex gap-2">
        <Input
          id="giftCode"
          data-testid="gift-redeem-code"
          type="text"
          placeholder="Enter your gift code"
          class="flex-1 font-mono uppercase"
          :value="code"
          @input="emit('update:code', ($event.target as HTMLInputElement).value)"
          @keydown.enter="emit('submit')"
        />
        <Button 
          type="button" 
          data-testid="gift-redeem-submit" 
          :disabled="redeeming || !code.trim()" 
          class="gap-2"
          @click="emit('submit')"
        >
          <Loader2 v-if="redeeming" class="size-4 animate-spin" />
          Redeem
        </Button>
      </div>
      <p class="text-xs text-muted-foreground">Enter the code you received and click redeem</p>
    </div>

    <!-- Error -->
    <Alert v-if="errorText" variant="destructive">
      <AlertCircle class="size-4" />
      <AlertTitle>Redemption Failed</AlertTitle>
      <AlertDescription>{{ errorText }}</AlertDescription>
    </Alert>

    <!-- Success Result -->
    <div 
      v-if="redeemedCode" 
      class="overflow-hidden rounded-xl border-2 border-success bg-success/5"
    >
      <div class="flex flex-col items-center justify-center p-6 text-center">
        <div class="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success/20">
          <PartyPopper class="size-8 text-success" />
        </div>
        
        <h3 class="text-lg font-semibold">Gift Code Redeemed!</h3>
        
        <div class="mt-4 flex items-center gap-2">
          <Cherry class="size-5 text-primary" />
          <span data-testid="gift-redeem-result-discount" class="text-2xl font-bold tabular-nums">
            +{{ redeemedDiscount }}
          </span>
          <span class="text-muted-foreground">berries added</span>
        </div>

        <p class="mt-2 text-sm text-muted-foreground">
          Code: <code data-testid="gift-redeem-result-code" class="font-mono">{{ redeemedCode }}</code>
        </p>
      </div>
    </div>

    <!-- Instructions -->
    <div v-if="!redeemedCode" class="rounded-lg border border-border/60 bg-muted/30 p-4">
      <h4 class="mb-2 text-sm font-medium">How to use gift codes</h4>
      <ul class="space-y-1 text-sm text-muted-foreground">
        <li>1. Enter your gift code in the field above</li>
        <li>2. Click "Redeem" to apply the code</li>
        <li>3. Berries will be available for your next spin</li>
      </ul>
    </div>
  </div>
</template>
