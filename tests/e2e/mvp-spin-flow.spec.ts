import { expect, test } from '@playwright/test';

test.describe('MVP spin flow (TDD)', () => {
  test('user can sign in via OAuth and open profile with wallet', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('auth-login-google').click();
    await page.waitForURL('**/');
    await expect(page.getByTestId('profile-wallet-balance')).toBeVisible();
  });

  test('buyer can top up wallet and see updated balance', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('auth-login-google').click();
    await page.waitForURL('**/');

    const before = Number(await page.getByTestId('profile-wallet-balance-value').innerText());

    await page.getByRole('spinbutton').fill('1000');
    await page.getByTestId('wallet-topup').click();
    await expect(page.getByTestId('wallet-topup-state')).toHaveText('Topup state: done');
    await expect(page.getByTestId('profile-wallet-balance-value')).not.toHaveText(String(before));
    const after = Number(await page.getByTestId('profile-wallet-balance-value').innerText());
    expect(after).toBeGreaterThan(before);
  });

  test('buyer can compose manual spin case and see quote', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('auth-login-google').click();
    await page.waitForURL('**/');
    await page.goto('/spin/compose');
    await expect(page.getByTestId('selected-count')).toBeVisible();
    await page.waitForLoadState('networkidle');

    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 0');
    await page.getByTestId('product-card-0-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 1');
    await page.getByTestId('product-card-1-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 2');
    await page.getByTestId('spin-quote-button').click();

    await expect(page.getByTestId('spin-quote-odds')).toHaveText('1/2');
    await expect(page.getByTestId('spin-quote-final-price')).toBeVisible();
  });

  test('buyer can apply promo code in quote', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('auth-login-google').click();
    await page.waitForURL('**/');
    await page.goto('/spin/compose');
    await expect(page.getByTestId('selected-count')).toBeVisible();
    await page.waitForLoadState('networkidle');

    await page.getByTestId('product-card-0-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 1');
    await page.getByTestId('product-card-1-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 2');
    await page.getByTestId('promo-code-input').fill('WELCOME10');
    await page.getByTestId('spin-quote-button').click();

    await expect(page.getByTestId('spin-quote-discount')).toContainText('Discount:');
    await expect(page.getByTestId('spin-quote-discount')).not.toHaveText('Discount: 0 berries');
  });

  test('buyer can spin and receive deterministic server result', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('auth-login-google').click();
    await page.waitForURL('**/');
    await page.goto('/spin/compose');
    await expect(page.getByTestId('selected-count')).toBeVisible();
    await page.waitForLoadState('networkidle');

    await page.getByTestId('product-card-0-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 1');
    await page.getByTestId('product-card-1-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 2');
    await page.getByTestId('spin-quote-button').click();
    await expect(page.getByTestId('spin-quote-final-price')).toBeVisible();

    await page.getByTestId('spin-submit-button').click();

    await expect(page.getByTestId('spin-result-item')).toBeVisible();
    await expect(page.getByTestId('spin-result-odds')).toBeVisible();
  });

  test('spin is persisted in history with detailed fields', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('auth-login-google').click();
    await page.waitForURL('**/');
    await page.goto('/spin/compose');
    await expect(page.getByTestId('selected-count')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.getByTestId('product-card-0-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 1');
    await page.getByTestId('product-card-1-add-to-spin').click();
    await expect(page.getByTestId('selected-count')).toHaveText('Selected: 2');
    await page.getByTestId('spin-quote-button').click();
    await expect(page.getByTestId('spin-quote-final-price')).toBeVisible();
    await page.getByTestId('spin-submit-button').click();

    await page.goto('/profile/history');

    await expect(page.getByTestId('history-spin-row-0')).toBeVisible();
    await expect(page.getByTestId('history-spin-row-0-status')).toBeVisible();
    await expect(page.getByTestId('history-spin-row-0-winning-item')).toBeVisible();
    await expect(page.getByTestId('history-spin-row-0-price')).toBeVisible();
  });
});
