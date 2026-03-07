<script setup lang="ts">
import { ref, computed } from 'vue';
import { ArrowLeft, Save, RefreshCw, Settings, Cherry, Shield, Gift, Zap, Database, ToggleLeft, ToggleRight } from 'lucide-vue-next';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Badge } from '~/components/ui/badge';
import { Separator } from '~/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';

definePageMeta({
  middleware: ['admin'],
});

// Config state from runtime config (simulated as editable)
const config = ref({
  // Wallet settings
  walletStartBonusBerries: 50,
  walletBerriesRate: 10,
  
  // Spin settings
  spinCaseCommissionBerries: 15,
  spinMaxItems: 20,
  
  // Anti-fraud settings
  antiFraudEnabled: true,
  antiFraudMaxTopupMinor: 3000000,
  antiFraudMaxSpinItems: 20,
  antiFraudMaxGiftRedeemsPerMinute: 20,
  
  // Topup limits
  topupLimitsEnabled: false,
  topupMinMoneyMinor: 1000,
  topupMaxMoneyMinor: -1,
  
  // Feature flags
  mockAdaptersEnabled: true,
  thumbnailResizeEnabled: false,
});

// AB flags state
const abFlags = ref({
  group_draw_underfill_action: 'extend',
  spin_cta_variant: 'default',
  spin_animation_variant: 'default',
  promo_badge_variant: 'default',
  show_price_breakdown: true,
});

const saving = ref(false);
const saveSuccess = ref(false);

async function saveConfig() {
  saving.value = true;
  saveSuccess.value = false;
  
  // Simulate API call
  await new Promise(resolve => setTimeout(resolve, 800));
  
  saving.value = false;
  saveSuccess.value = true;
  
  setTimeout(() => {
    saveSuccess.value = false;
  }, 3000);
}

function toggleBoolean(obj: Record<string, any>, key: string) {
  obj[key] = !obj[key];
}

const formatCurrency = (minor: number) => {
  return (minor / 100).toLocaleString('ru-RU', { style: 'currency', currency: 'RUB' });
};
</script>

<template>
  <main class="min-h-screen pb-12">
    <!-- Header -->
    <div class="border-b bg-background/80 backdrop-blur-sm">
      <div class="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
        <div class="flex items-center gap-4">
          <Button as-child variant="ghost" size="icon" class="h-8 w-8">
            <NuxtLink to="/">
              <ArrowLeft class="size-4" />
            </NuxtLink>
          </Button>
          <div>
            <h1 class="text-lg font-semibold">Admin Settings</h1>
            <p class="text-xs text-muted-foreground">Configure platform parameters</p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <Badge variant="destructive" class="gap-1">
            <Shield class="size-3" />
            Admin Only
          </Badge>
          <Button 
            :disabled="saving"
            class="gap-2"
            @click="saveConfig"
          >
            <Save v-if="!saving" class="size-4" />
            <RefreshCw v-else class="size-4 animate-spin" />
            {{ saving ? 'Saving...' : 'Save Changes' }}
          </Button>
        </div>
      </div>
    </div>

    <!-- Content -->
    <div class="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Alert v-if="saveSuccess" class="mb-6 border-success/50 bg-success/10">
        <AlertTitle class="text-success">Settings Saved</AlertTitle>
        <AlertDescription>Your configuration changes have been saved successfully.</AlertDescription>
      </Alert>

      <div class="grid gap-6">
        <!-- Wallet Settings -->
        <Card class="surface-panel">
          <CardHeader>
            <div class="flex items-center gap-2">
              <Cherry class="size-5 text-primary" />
              <CardTitle>Wallet Settings</CardTitle>
            </div>
            <CardDescription>Configure wallet and berry conversion settings</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="startBonus">Starting Bonus (Berries)</Label>
                <Input 
                  id="startBonus"
                  type="number" 
                  v-model.number="config.walletStartBonusBerries"
                />
                <p class="text-xs text-muted-foreground">Berries credited to new users</p>
              </div>
              <div class="space-y-2">
                <Label for="berriesRate">Berries Rate (per 100 RUB)</Label>
                <Input 
                  id="berriesRate"
                  type="number" 
                  v-model.number="config.walletBerriesRate"
                />
                <p class="text-xs text-muted-foreground">Conversion rate for top-ups</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- Spin Settings -->
        <Card class="surface-panel">
          <CardHeader>
            <div class="flex items-center gap-2">
              <Zap class="size-5 text-primary" />
              <CardTitle>Spin Settings</CardTitle>
            </div>
            <CardDescription>Configure spin pricing and limits</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="commission">Case Commission (Berries)</Label>
                <Input 
                  id="commission"
                  type="number" 
                  v-model.number="config.spinCaseCommissionBerries"
                />
                <p class="text-xs text-muted-foreground">Added to average item price</p>
              </div>
              <div class="space-y-2">
                <Label for="maxItems">Max Items per Case</Label>
                <Input 
                  id="maxItems"
                  type="number" 
                  v-model.number="config.spinMaxItems"
                />
                <p class="text-xs text-muted-foreground">Maximum items allowed in a case</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- Anti-Fraud Settings -->
        <Card class="surface-panel">
          <CardHeader>
            <div class="flex items-center gap-2">
              <Shield class="size-5 text-primary" />
              <CardTitle>Anti-Fraud Settings</CardTitle>
            </div>
            <CardDescription>Configure rate limits and fraud prevention</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            <div class="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p class="font-medium">Anti-Fraud Enabled</p>
                <p class="text-sm text-muted-foreground">Enable fraud detection checks</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                @click="toggleBoolean(config, 'antiFraudEnabled')"
              >
                <ToggleRight v-if="config.antiFraudEnabled" class="size-6 text-success" />
                <ToggleLeft v-else class="size-6 text-muted-foreground" />
              </Button>
            </div>

            <div class="grid gap-4 sm:grid-cols-3">
              <div class="space-y-2">
                <Label for="maxTopup">Max Topup Amount</Label>
                <Input 
                  id="maxTopup"
                  type="number" 
                  v-model.number="config.antiFraudMaxTopupMinor"
                />
                <p class="text-xs text-muted-foreground">{{ formatCurrency(config.antiFraudMaxTopupMinor) }}</p>
              </div>
              <div class="space-y-2">
                <Label for="maxSpinItems">Max Spin Items</Label>
                <Input 
                  id="maxSpinItems"
                  type="number" 
                  v-model.number="config.antiFraudMaxSpinItems"
                />
              </div>
              <div class="space-y-2">
                <Label for="maxGiftRedeems">Gift Redeems/min</Label>
                <Input 
                  id="maxGiftRedeems"
                  type="number" 
                  v-model.number="config.antiFraudMaxGiftRedeemsPerMinute"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- Topup Limits -->
        <Card class="surface-panel">
          <CardHeader>
            <div class="flex items-center gap-2">
              <Database class="size-5 text-primary" />
              <CardTitle>Topup Limits</CardTitle>
            </div>
            <CardDescription>Configure minimum and maximum topup amounts</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            <div class="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p class="font-medium">Topup Limits Enabled</p>
                <p class="text-sm text-muted-foreground">Enforce min/max topup amounts</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                @click="toggleBoolean(config, 'topupLimitsEnabled')"
              >
                <ToggleRight v-if="config.topupLimitsEnabled" class="size-6 text-success" />
                <ToggleLeft v-else class="size-6 text-muted-foreground" />
              </Button>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="minTopup">Minimum Topup</Label>
                <Input 
                  id="minTopup"
                  type="number" 
                  v-model.number="config.topupMinMoneyMinor"
                  :disabled="!config.topupLimitsEnabled"
                />
                <p class="text-xs text-muted-foreground">{{ formatCurrency(config.topupMinMoneyMinor) }}</p>
              </div>
              <div class="space-y-2">
                <Label for="maxTopupLimit">Maximum Topup (-1 = unlimited)</Label>
                <Input 
                  id="maxTopupLimit"
                  type="number" 
                  v-model.number="config.topupMaxMoneyMinor"
                  :disabled="!config.topupLimitsEnabled"
                />
                <p class="text-xs text-muted-foreground">
                  {{ config.topupMaxMoneyMinor === -1 ? 'Unlimited' : formatCurrency(config.topupMaxMoneyMinor) }}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <!-- AB Flags -->
        <Card class="surface-panel">
          <CardHeader>
            <div class="flex items-center gap-2">
              <Gift class="size-5 text-primary" />
              <CardTitle>A/B Test Flags</CardTitle>
            </div>
            <CardDescription>Configure experiment default values</CardDescription>
          </CardHeader>
          <CardContent class="space-y-4">
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="space-y-2">
                <Label for="underfill">Group Draw Underfill Action</Label>
                <select 
                  id="underfill"
                  v-model="abFlags.group_draw_underfill_action"
                  class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="extend">Extend</option>
                  <option value="cancel">Cancel</option>
                </select>
              </div>
              <div class="space-y-2">
                <Label for="ctaVariant">Spin CTA Variant</Label>
                <select 
                  id="ctaVariant"
                  v-model="abFlags.spin_cta_variant"
                  class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="default">Default</option>
                  <option value="primary">Primary</option>
                  <option value="secondary">Secondary</option>
                </select>
              </div>
              <div class="space-y-2">
                <Label for="animationVariant">Spin Animation Variant</Label>
                <select 
                  id="animationVariant"
                  v-model="abFlags.spin_animation_variant"
                  class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="default">Default</option>
                  <option value="wheel">Wheel</option>
                  <option value="cards">Cards</option>
                </select>
              </div>
              <div class="space-y-2">
                <Label for="promoBadge">Promo Badge Variant</Label>
                <select 
                  id="promoBadge"
                  v-model="abFlags.promo_badge_variant"
                  class="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                >
                  <option value="default">Default</option>
                  <option value="highlight">Highlight</option>
                  <option value="minimal">Minimal</option>
                </select>
              </div>
            </div>

            <Separator />

            <div class="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p class="font-medium">Show Price Breakdown</p>
                <p class="text-sm text-muted-foreground">Display detailed pricing in spin flow</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                @click="toggleBoolean(abFlags, 'show_price_breakdown')"
              >
                <ToggleRight v-if="abFlags.show_price_breakdown" class="size-6 text-success" />
                <ToggleLeft v-else class="size-6 text-muted-foreground" />
              </Button>
            </div>
          </CardContent>
        </Card>

        <!-- Feature Toggles -->
        <Card class="surface-panel">
          <CardHeader>
            <div class="flex items-center gap-2">
              <Settings class="size-5 text-primary" />
              <CardTitle>Feature Toggles</CardTitle>
            </div>
            <CardDescription>Enable or disable platform features</CardDescription>
          </CardHeader>
          <CardContent class="space-y-3">
            <div class="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p class="font-medium">Mock Adapters</p>
                <p class="text-sm text-muted-foreground">Use mock implementations for external services</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                @click="toggleBoolean(config, 'mockAdaptersEnabled')"
              >
                <ToggleRight v-if="config.mockAdaptersEnabled" class="size-6 text-success" />
                <ToggleLeft v-else class="size-6 text-muted-foreground" />
              </Button>
            </div>

            <div class="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p class="font-medium">Thumbnail Resize</p>
                <p class="text-sm text-muted-foreground">Enable image thumbnail generation</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                @click="toggleBoolean(config, 'thumbnailResizeEnabled')"
              >
                <ToggleRight v-if="config.thumbnailResizeEnabled" class="size-6 text-success" />
                <ToggleLeft v-else class="size-6 text-muted-foreground" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  </main>
</template>
