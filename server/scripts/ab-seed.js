#!/usr/bin/env node

const baseUrl = (process.env.AB_PLATFORM_BASE_URL || '').replace(/\/$/, '')
if (!baseUrl) {
  console.error('AB_PLATFORM_BASE_URL is required')
  process.exit(1)
}

const actorUserId = process.env.AB_ACTOR_USER_ID || 'seed-admin'
const actorRoles = process.env.AB_ACTOR_ROLES || 'admin,experimenter'

const flags = [
  {
    key: 'group_draw_underfill_action',
    value_type: 'FLAG_VALUE_TYPE_STRING',
    default_value: { s: 'extend' },
    description: 'Action when group draw is underfilled',
  },
  {
    key: 'spin_cta_variant',
    value_type: 'FLAG_VALUE_TYPE_STRING',
    default_value: { s: 'default' },
    description: 'Spin CTA visual variant',
  },
  {
    key: 'spin_animation_variant',
    value_type: 'FLAG_VALUE_TYPE_STRING',
    default_value: { s: 'default' },
    description: 'Spin animation variant',
  },
  {
    key: 'promo_badge_variant',
    value_type: 'FLAG_VALUE_TYPE_STRING',
    default_value: { s: 'default' },
    description: 'Promo badge visual variant',
  },
  {
    key: 'show_price_breakdown',
    value_type: 'FLAG_VALUE_TYPE_BOOL',
    default_value: { b: true },
    description: 'Show price breakdown in UI',
  },
]

const eventTypes = [
  {
    key: 'spin_completed',
    flag_key: 'spin_animation_variant',
    name: 'Spin completed',
    description: 'User completed a spin',
    requires_exposure: true,
    required_props: ['spinId', 'finalPriceBerries'],
  },
  {
    key: 'wallet_topup',
    flag_key: 'show_price_breakdown',
    name: 'Wallet topup',
    description: 'User created wallet topup',
    requires_exposure: false,
    required_props: ['topupId', 'amountMoneyMinor'],
  },
  {
    key: 'gift_redeemed',
    flag_key: 'promo_badge_variant',
    name: 'Gift redeemed',
    description: 'User redeemed gift code',
    requires_exposure: true,
    required_props: ['code', 'discountBerries'],
  },
  {
    key: 'promo_applied',
    flag_key: 'promo_badge_variant',
    name: 'Promo applied',
    description: 'User applied promo code',
    requires_exposure: true,
    required_props: ['code', 'discountBerries'],
  },
  {
    key: 'group_draw_joined',
    flag_key: 'group_draw_underfill_action',
    name: 'Group draw joined',
    description: 'User joined group draw',
    requires_exposure: true,
    required_props: ['groupId'],
  },
]

const metricDefinitions = [
  {
    key: 'spin_completed_count',
    name: 'Spin completed count',
    formula_type: 'METRIC_FORMULA_TYPE_COUNT',
    aggregation_unit: 'METRIC_AGGREGATION_UNIT_EVENTS',
    numerator_event_type_key: 'spin_completed',
    requires_exposure: true,
  },
  {
    key: 'wallet_topup_unique_users',
    name: 'Wallet topup unique users',
    formula_type: 'METRIC_FORMULA_TYPE_UNIQUE_USERS',
    aggregation_unit: 'METRIC_AGGREGATION_UNIT_USERS',
    numerator_event_type_key: 'wallet_topup',
    requires_exposure: false,
  },
  {
    key: 'promo_apply_rate',
    name: 'Promo apply rate',
    formula_type: 'METRIC_FORMULA_TYPE_RATE',
    aggregation_unit: 'METRIC_AGGREGATION_UNIT_USERS',
    numerator_event_type_key: 'promo_applied',
    denominator_event_type_key: 'spin_completed',
    requires_exposure: true,
  },
]

async function call(path, body) {
  const response = await fetch(`${baseUrl}/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-user-id': actorUserId,
      'x-roles': actorRoles,
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(`${path}: ${response.status} ${message}`)
  }

  return response.json().catch(() => ({}))
}

async function run() {
  for (const flag of flags) {
    try {
      await call('ab.experiment_registry.v1.FlagsService/CreateFlag', flag)
      console.log(`flag upserted: ${flag.key}`)
    } catch (error) {
      console.warn(`flag skipped: ${flag.key} (${error.message})`)
    }
  }

  for (const eventType of eventTypes) {
    try {
      await call('events.v1.EventsService/UpsertEventType', eventType)
      console.log(`event type upserted: ${eventType.key}`)
    } catch (error) {
      console.warn(`event type skipped: ${eventType.key} (${error.message})`)
    }
  }

  for (const metric of metricDefinitions) {
    try {
      await call('metrics.v1.MetricsService/UpsertMetricDefinition', metric)
      console.log(`metric upserted: ${metric.key}`)
    } catch (error) {
      console.warn(`metric skipped: ${metric.key} (${error.message})`)
    }
  }
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})
