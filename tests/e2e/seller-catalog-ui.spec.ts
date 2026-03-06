import { expect, test } from '@playwright/test';

test.describe('Seller catalog UI', () => {
  test('seller can create and edit product from cabinet page', async ({ page }) => {
    await page.goto('/api/v1/auth/mock-login?provider=google&role=SELLER&returnTo=/seller/catalog');
    await page.waitForURL('**/seller/catalog');

    await page.getByTestId('seller-product-title').fill('UI Seller Product');
    await page.getByTestId('seller-product-price').fill('2222');
    await page.getByTestId('seller-product-create').click();

    await expect(page.getByText('UI Seller Product | 2222 | ACTIVE')).toBeVisible();

    await page.getByTestId('seller-edit-title-0').fill('UI Seller Product Updated');
    await page.getByTestId('seller-edit-price-0').fill('3333');
    await page.getByTestId('seller-edit-save-0').click();

    await expect(page.getByText('UI Seller Product Updated | 3333')).toBeVisible();
  });
});
