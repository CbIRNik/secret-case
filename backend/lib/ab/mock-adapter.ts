import type { AbFlagsAdapter } from './contract';

const DEFAULT_FLAGS: Record<string, unknown> = {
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
