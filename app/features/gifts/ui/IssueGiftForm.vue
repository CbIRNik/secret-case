<script setup lang="ts">
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';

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
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Gift code params</CardTitle>
    </CardHeader>
    <CardContent class="space-y-3">
    <label class="block space-y-1">
      <span class="text-sm">Max uses</span>
      <Input
        data-testid="gift-max-uses"
        type="number"
        min="1"
        :value="maxUses"
        @input="emit('update:maxUses', Number(($event.target as HTMLInputElement).value))"
      />
    </label>

    <label class="block space-y-1">
      <span class="text-sm">Discount (berries)</span>
      <Input
        data-testid="gift-discount"
        type="number"
        min="1"
        :value="discountBerries"
        @input="emit('update:discountBerries', Number(($event.target as HTMLInputElement).value))"
      />
    </label>

    <label class="block space-y-1">
      <span class="text-sm">TTL hours (optional)</span>
      <Input
        data-testid="gift-ttl"
        type="number"
        min="0"
        :value="ttlHours"
        @input="emit('update:ttlHours', Number(($event.target as HTMLInputElement).value))"
      />
    </label>

    <Button type="button" data-testid="gift-create" :disabled="creating" @click="emit('submit')">
      Create gift code
    </Button>

    <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>

    <div v-if="createdCode" class="rounded-md border bg-muted/40 p-3 space-y-1">
      <p data-testid="gift-created-code">{{ createdCode }}</p>
      <p data-testid="gift-created-discount">{{ createdDiscount }} berries</p>
    </div>
    </CardContent>
  </Card>
</template>
