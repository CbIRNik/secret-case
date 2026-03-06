import { expect, test } from '@playwright/test';

test.describe('Moderation catalog UI', () => {
  test('moderator can block and unblock product from cabinet', async ({ page }) => {
    await page.goto('/api/v1/auth/mock-login?provider=google&role=MODERATOR&returnTo=/moderation/catalog');
    await page.waitForURL('**/moderation/catalog');

    const toggle = page.getByTestId('moderation-toggle-prd_1');
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.getByText('BLOCKED').first()).toBeVisible();

    await toggle.click();
    await expect(page.getByText('ACTIVE').first()).toBeVisible();
  });
});
