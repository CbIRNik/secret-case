import type { AbFlagsAdapter } from './contract';

const DEFAULT_FLAGS: Record<string, unknown> = {
  // existing spin flags
  spin_button_variant: 'primary',
  spin_blink_enabled: true,
  spin_animation_speed_ms: 800,

  // production flags from roadmap
  group_draw_underfill_action: 'extend',
  spin_cta_variant: 'default',
  spin_animation_variant: 'default',
  promo_badge_variant: 'default',
  show_price_breakdown: true,
};

export const mockAbFlagsAdapter: AbFlagsAdapter = {
  async getFlags(input) {
    const response: Record<string, unknown> = {};
    for (const key of input.keys) {
      response[key] = key in DEFAULT_FLAGS ? DEFAULT_FLAGS[key] : null;
    }
    return response;
  },
};
