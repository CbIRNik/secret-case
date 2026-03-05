import type { AbFlagsAdapter } from './contract';

const DEFAULT_FLAGS: Record<string, unknown> = {
  spin_button_variant: 'primary',
  spin_blink_enabled: true,
  spin_animation_speed_ms: 800,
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
