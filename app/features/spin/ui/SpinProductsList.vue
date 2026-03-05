<script setup lang="ts">
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '~/components/ui/card';

defineProps<{
  products: Array<{ id: string; title: string; priceMinor: number }>;
}>();

const emit = defineEmits<{
  add: [productId: string];
}>();
</script>

<template>
  <section class="grid gap-3">
    <Card v-for="(product, index) in products" :key="product.id">
      <CardHeader>
        <CardTitle class="text-base">{{ product.title }}</CardTitle>
      </CardHeader>
      <CardContent>
        <p class="text-sm text-muted-foreground">{{ product.priceMinor / 100 }} RUB</p>
      </CardContent>
      <CardFooter>
        <Button
          type="button"
          variant="outline"
          :data-testid="`product-card-${index}-add-to-spin`"
          @click="emit('add', product.id)"
        >
          Add to spin
        </Button>
      </CardFooter>
    </Card>
  </section>
</template>
