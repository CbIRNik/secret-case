import { expect, test } from '@playwright/test';

test.describe('AB flags mock', () => {
  test('returns default flags by keys', async ({ request }) => {
    const response = await request.get('/api/v1/ab/flags?keys=spin_button_variant,spin_blink_enabled');
    expect(response.status()).toBe(200);
    const body = await response.json();

    expect(body.flags.spin_button_variant).toBe('primary');
    expect(body.flags.spin_blink_enabled).toBe(true);
  });
});
