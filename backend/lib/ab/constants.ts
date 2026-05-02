export const AB_FLAGS = [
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
] as const;

export const AB_EXPOSURE_EVENT_BY_FLAG = {
  group_draw_underfill_action: 'group_draw_underfill_action_exposure',
  spin_cta_variant: 'spin_cta_variant_exposure',
  spin_animation_variant: 'spin_animation_variant_exposure',
  promo_badge_variant: 'promo_badge_variant_exposure',
  show_price_breakdown: 'show_price_breakdown_exposure',
} as const;

export const AB_TRACKED_EVENT_FLAG_MAP = {
  spin_completed: 'spin_animation_variant',
  wallet_topup: 'show_price_breakdown',
  gift_redeemed: 'promo_badge_variant',
  promo_applied: 'promo_badge_variant',
  group_draw_joined: 'group_draw_underfill_action',
} as const;

export const AB_EXPOSURE_EVENT_TYPES = [
  {
    key: 'group_draw_underfill_action_exposure',
    flag_key: 'group_draw_underfill_action',
    name: 'Group draw underfill action exposure',
    description: 'Assignment exposure for group draw underfill action',
    requires_exposure: false,
    is_exposure: true,
    required_props: ['flagKey', 'experimentKey', 'variantKey'],
  },
  {
    key: 'spin_cta_variant_exposure',
    flag_key: 'spin_cta_variant',
    name: 'Spin CTA exposure',
    description: 'Assignment exposure for spin CTA variant',
    requires_exposure: false,
    is_exposure: true,
    required_props: ['flagKey', 'experimentKey', 'variantKey'],
  },
  {
    key: 'spin_animation_variant_exposure',
    flag_key: 'spin_animation_variant',
    name: 'Spin animation exposure',
    description: 'Assignment exposure for spin animation variant',
    requires_exposure: false,
    is_exposure: true,
    required_props: ['flagKey', 'experimentKey', 'variantKey'],
  },
  {
    key: 'promo_badge_variant_exposure',
    flag_key: 'promo_badge_variant',
    name: 'Promo badge exposure',
    description: 'Assignment exposure for promo badge variant',
    requires_exposure: false,
    is_exposure: true,
    required_props: ['flagKey', 'experimentKey', 'variantKey'],
  },
  {
    key: 'show_price_breakdown_exposure',
    flag_key: 'show_price_breakdown',
    name: 'Price breakdown exposure',
    description: 'Assignment exposure for price breakdown flag',
    requires_exposure: false,
    is_exposure: true,
    required_props: ['flagKey', 'experimentKey', 'variantKey'],
  },
] as const;

export const AB_GOAL_EVENT_TYPES = [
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
] as const;

export const AB_EVENT_TYPES = [
  ...AB_EXPOSURE_EVENT_TYPES,
  ...AB_GOAL_EVENT_TYPES,
] as const;

export const AB_METRIC_DEFINITIONS = [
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
] as const;
