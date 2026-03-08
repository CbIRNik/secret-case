import type { H3Event } from 'h3';
import { createServerAbTestService } from './service';
import { isAbPlatformEnabled } from './runtime';

const TRACKING_FLAG_MAP: Record<string, string> = {
  spin_completed: 'spin_animation_variant',
  wallet_topup: 'show_price_breakdown',
  gift_redeemed: 'promo_badge_variant',
  promo_applied: 'promo_badge_variant',
  group_draw_joined: 'group_draw_underfill_action',
};

export async function trackAbEvent(
  event: H3Event,
  payload: {
    eventTypeKey: keyof typeof TRACKING_FLAG_MAP;
    userId: string;
    props?: Record<string, unknown>;
  },
): Promise<void> {
  if (!isAbPlatformEnabled(event)) {
    return;
  }

  try {
    const service = createServerAbTestService(event);
    const flagKey = TRACKING_FLAG_MAP[payload.eventTypeKey]!;
    const decision = await service.decide({
      flag_key: flagKey,
      user_id: payload.userId,
    });

    await service.trackEvent({
      eventTypeKey: payload.eventTypeKey,
      userId: payload.userId,
      decisionId: decision.decisionId,
      token: decision.token,
      props: payload.props,
    });
  } catch {
    // AB event tracking must not break primary business flow.
  }
}
