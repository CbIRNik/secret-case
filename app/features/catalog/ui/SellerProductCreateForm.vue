<script setup lang="ts">
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';

defineProps<{
  title: string;
  priceMinor: number;
  busy: boolean;
  errorText: string | null;
}>();

const emit = defineEmits<{
  submit: [];
  'update:title': [value: string];
  'update:priceMinor': [value: number];
}>();
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle>Create product</CardTitle>
    </CardHeader>
    <CardContent class="space-y-3">
    <label class="block space-y-1">
      <span class="text-sm">Title</span>
      <Input
        data-testid="seller-product-title"
        type="text"
        :value="title"
        @input="emit('update:title', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <label class="block space-y-1">
      <span class="text-sm">Price (minor units)</span>
      <Input
        data-testid="seller-product-price"
        type="number"
        min="1"
        :value="priceMinor"
        @input="emit('update:priceMinor', Number(($event.target as HTMLInputElement).value))"
      />
    </label>
    <Button
      type="button"
      data-testid="seller-product-create"
      :disabled="busy"
      @click="emit('submit')"
    >
      Create
    </Button>
    <p v-if="errorText" class="text-sm text-red-600">{{ errorText }}</p>
    </CardContent>
  </Card>
</template>
