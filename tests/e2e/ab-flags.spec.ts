import { expect, test } from '@playwright/test';

test.describe('AB flags and relay', () => {
  test('returns roadmap defaults by keys', async ({ request }) => {
    const response = await request.get('/api/v1/ab/flags?keys=group_draw_underfill_action,spin_cta_variant,spin_animation_variant,promo_badge_variant,show_price_breakdown');
    expect(response.status()).toBe(200);
    const body = await response.json();

    expect(body.flags.group_draw_underfill_action).toBe('extend');
    expect(body.flags.spin_cta_variant).toBe('default');
    expect(body.flags.spin_animation_variant).toBe('default');
    expect(body.flags.promo_badge_variant).toBe('default');
    expect(body.flags.show_price_breakdown).toBe(true);
  });

  test('relay endpoint is protected when AB platform is disabled', async ({ request }) => {
    const response = await request.post('/api/ab/ab.decision.v1.DecisionAdminService/Decide', {
      data: {
        flag_key: 'spin_cta_variant',
        user_id: 'e2e-user',
      },
    });

    expect(response.status()).toBe(503);
  });
});
