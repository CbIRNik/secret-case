<script setup lang="ts">
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';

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
  <Card>
    <CardHeader>
      <CardTitle>Redeem code</CardTitle>
    </CardHeader>
    <CardContent class="space-y-3">
    <Input
      data-testid="gift-redeem-code"
      type="text"
      placeholder="Enter gift code"
      :value="code"
      @input="emit('update:code', ($event.target as HTMLInputElement).value)"
    />

    <Button type="button" data-testid="gift-redeem-submit" :disabled="redeeming" @click="emit('submit')">
      Redeem
    </Button>

    <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>

    <div v-if="redeemedCode" class="rounded-md border bg-muted/40 p-3 space-y-1">
      <p data-testid="gift-redeem-result-code">{{ redeemedCode }}</p>
      <p data-testid="gift-redeem-result-discount">{{ redeemedDiscount }} berries</p>
    </div>
    </CardContent>
  </Card>
</template>
