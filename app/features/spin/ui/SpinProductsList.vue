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
  <section class="grid gap-3 sm:grid-cols-2">
    <Card v-for="(product, index) in products" :key="product.id" class="border-border/70 bg-background/55">
      <CardHeader class="pb-2">
        <CardTitle class="line-clamp-2 text-base">{{ product.title }}</CardTitle>
      </CardHeader>
      <CardContent class="space-y-1 text-sm">
        <p class="text-muted-foreground">ID: {{ product.id }}</p>
        <p class="font-medium">{{ product.priceMinor / 100 }} RUB</p>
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
