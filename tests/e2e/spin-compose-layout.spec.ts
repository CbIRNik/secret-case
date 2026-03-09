import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

type SelectedItem = {
  id: string;
  productId: string;
};

test.describe.configure({ mode: "serial", timeout: 60_000 });

async function mockLogin(page: Page, returnTo = "/") {
  await page.goto(
    `/api/v1/auth/mock-login?provider=google&returnTo=${encodeURIComponent(returnTo)}`,
  );
  await page.waitForURL(`**${returnTo === "/" ? "/" : returnTo}`);
}

async function loadCatalogIds(page: Page, count = 3) {
  const catalogResponse = await page.request.get("/api/v1/catalog/products");
  expect(catalogResponse.ok()).toBeTruthy();

  const catalogPayload = (await catalogResponse.json()) as {
    items: Array<{ id: string }>;
  };
  const ids = catalogPayload.items.slice(0, count).map((item) => item.id);
  expect(ids.length).toBeGreaterThanOrEqual(Math.min(count, 2));
  return ids;
}

function buildSelections(ids: string[], total: number): SelectedItem[] {
  return Array.from({ length: total }, (_, index) => ({
    id: `selection-${index + 1}`,
    productId: ids[index % ids.length]!,
  }));
}

async function seedSpinState(
  page: Page,
  selectedItems: SelectedItem[],
  options?: { locale?: "ru" | "en" },
) {
  await page.waitForURL("**/spin/compose");
  await expect(page.getByTestId("spin-compose-secondary-header")).toBeVisible();

  await page.evaluate(
    ({ nextLocale, state }) => {
      if (nextLocale) {
        window.localStorage.setItem("spinberry-locale", nextLocale);
      }

      const payload = JSON.stringify({
        selectedItems: state,
        excludedIds: [],
        code: "",
      });

      localStorage.setItem("spin-composer-state:v1", payload);
      sessionStorage.setItem("spin-composer-state:v1", payload);
    },
    {
      nextLocale: options?.locale,
      state: selectedItems,
    },
  );

  await page.reload();
  await page.waitForURL("**/spin/compose");
  await expect(page.getByTestId("spin-controls-panel")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByTestId("spin-products-panel")).toBeVisible({
    timeout: 15000,
  });
}

async function getCsrfHeaders(page: Page) {
  const cookies = await page.context().cookies();
  const csrfToken = cookies.find((cookie) => cookie.name === "sb_csrf")?.value;
  expect(csrfToken).toBeTruthy();

  return {
    "X-CSRF-Token": csrfToken as string,
  };
}

async function topupWallet(page: Page, amountMoneyMinor = 1_500) {
  const csrfHeaders = await getCsrfHeaders(page);
  const idempotencyKey = `spin-compose-layout-${randomUUID()}`;

  const createTopupResponse = await page.request.post("/api/v1/wallet/topups", {
    headers: {
      ...csrfHeaders,
      "Idempotency-Key": idempotencyKey,
      "X-Antifraud-Mock": "allow",
    },
    data: {
      amountMoneyMinor,
      currency: "RUB",
    },
  });
  expect(createTopupResponse.status()).toBe(200);

  const created = (await createTopupResponse.json()) as {
    topup: { id: string };
  };

  const webhookResponse = await page.request.post("/api/v1/payments", {
    headers: csrfHeaders,
    data: {
      type: "payment_succeeded",
      topupId: created.topup.id,
    },
  });

  expect(webhookResponse.status()).toBe(200);
}

async function switchLocale(page: Page, label: "English" | "Русский", lang: "en" | "ru") {
  await page.getByTestId("header-locale-control").click();
  await page.getByRole("menuitemradio", { name: label }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", lang);
}

test("spin compose SSR fallback keeps panel structure visible while client bootstraps", async ({
  page,
}) => {
  await mockLogin(page, "/spin/compose");

  const response = await page.request.get("/spin/compose");
  expect(response.ok()).toBeTruthy();

  const html = await response.text();
  expect(html).toContain('data-testid="spin-controls-panel-skeleton"');
  expect(html).toContain('data-testid="spin-controls-section-skeleton"');
  expect(html).toContain('data-testid="spin-products-panel-skeleton"');
  expect(html).toContain('data-testid="spin-products-shell-skeleton"');
});

test("spin compose keeps empty products panel compact instead of stretching full height", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockLogin(page, "/spin/compose");

  const controlsPanel = page.getByTestId("spin-controls-panel");
  const productsPanel = page.getByTestId("spin-products-panel");
  const productsShell = page.getByTestId("selected-products-shell");

  await expect(controlsPanel).toBeVisible({ timeout: 15000 });
  await expect(productsPanel).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId("spin-empty-open-catalog-link")).toBeVisible({ timeout: 15000 });

  const [controlsBox, productsBox, shellBox] = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    productsShell.boundingBox(),
  ]);

  expect(controlsBox).not.toBeNull();
  expect(productsBox).not.toBeNull();
  expect(shellBox).not.toBeNull();
  expect(
    Math.abs((productsBox?.height ?? 0) - (controlsBox?.height ?? 0)),
  ).toBeLessThan(3);
  expect(shellBox?.height ?? 0).toBeLessThan(180);
});

test("spin compose desktop split keeps height, scroll and padding after reload", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockLogin(page, "/spin/compose");

  const ids = await loadCatalogIds(page);
  const selectedItems = buildSelections(ids, 20);

  await seedSpinState(page, selectedItems);
  await expect(page.getByTestId("selected-count")).toHaveText("20", {
    timeout: 15000,
  });

  const controlsPanel = page.getByTestId("spin-controls-panel");
  const productsPanel = page.getByTestId("spin-products-panel");
  const caseSection = page.getByTestId("spin-case-section");
  const controlsSection = page.getByTestId("spin-controls-section");
  const selectedProductsGrid = page.getByTestId("selected-products-grid");
  const activateCodesButton = page.getByTestId("spin-activate-codes-button");
  const spinSubmitButton = page.getByTestId("spin-submit-button");

  const [controlsBoxBeforeReload, productsBoxBeforeReload] = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
  ]);
  const footerBoxBeforeReload = await page.locator("footer").boundingBox();

  expect(controlsBoxBeforeReload).not.toBeNull();
  expect(productsBoxBeforeReload).not.toBeNull();
  expect(
    Math.abs(
      (controlsBoxBeforeReload?.height ?? 0) -
        (productsBoxBeforeReload?.height ?? 0),
    ),
  ).toBeLessThan(3);

  const viewportHeight = page.viewportSize()?.height ?? 900;
  expect(controlsBoxBeforeReload?.height ?? 0).toBeGreaterThan(
    viewportHeight * 0.5,
  );

  if (controlsBoxBeforeReload && footerBoxBeforeReload) {
    const gapToFooter =
      footerBoxBeforeReload.y -
      (controlsBoxBeforeReload.y + controlsBoxBeforeReload.height);
    expect(gapToFooter).toBeLessThan(viewportHeight * 0.22);
  }

  expect(
    Math.abs(
      (controlsBoxBeforeReload?.width ?? 0) - (productsBoxBeforeReload?.width ?? 0),
    ),
  ).toBeLessThan(1);

  await page.waitForTimeout(600);
  const [controlsWidthAfterHydrationSettles, productsWidthAfterHydrationSettles] =
    await Promise.all([controlsPanel.boundingBox(), productsPanel.boundingBox()]);

  expect(controlsWidthAfterHydrationSettles).not.toBeNull();
  expect(productsWidthAfterHydrationSettles).not.toBeNull();
  expect(
    Math.abs(
      (controlsWidthAfterHydrationSettles?.width ?? 0) -
        (controlsBoxBeforeReload?.width ?? 0),
    ),
  ).toBeLessThan(1);
  expect(
    Math.abs(
      (productsWidthAfterHydrationSettles?.width ?? 0) -
        (productsBoxBeforeReload?.width ?? 0),
    ),
  ).toBeLessThan(1);

  await expect(selectedProductsGrid).toBeVisible();
  const overflowY = await selectedProductsGrid.evaluate(
    (node) => window.getComputedStyle(node).overflowY,
  );
  expect(["auto", "scroll"]).toContain(overflowY);

  const scrollProbe = await selectedProductsGrid.evaluate((node) => {
    const before = node.scrollTop;
    node.scrollTop = before + 200;
    return {
      after: node.scrollTop,
      clientHeight: node.clientHeight,
      scrollHeight: node.scrollHeight,
    };
  });

  expect(scrollProbe.scrollHeight).toBeGreaterThan(scrollProbe.clientHeight);
  expect(scrollProbe.after).toBeGreaterThan(0);

  await topupWallet(page);
  await activateCodesButton.click();
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible();
  await expect(spinSubmitButton).toBeEnabled();

  const initialButtonBox = await spinSubmitButton.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    };
  });
  const baselineButtonY = initialButtonBox?.y ?? 0;
  const baselineScrollY = await page.evaluate(() => window.scrollY);

  await spinSubmitButton.click();
  await expect(page.getByTestId("spin-result-item")).toBeVisible({ timeout: 15000 });

  const nextButtonBox = await spinSubmitButton.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return {
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
    };
  });
  const nextButtonY = nextButtonBox?.y ?? baselineButtonY;
  const nextScrollY = await page.evaluate(() => window.scrollY);
  expect(Math.abs(nextButtonY - baselineButtonY)).toBeLessThan(4);
  expect(Math.abs(nextScrollY - baselineScrollY)).toBeLessThan(2);

  const [controlsPaddingBottom, casePaddingBottom, productsPaddingBottom] =
    await Promise.all([
      controlsSection.evaluate((node) =>
        Number.parseFloat(window.getComputedStyle(node).paddingBottom),
      ),
      caseSection.evaluate((node) =>
        Number.parseFloat(window.getComputedStyle(node).paddingBottom),
      ),
      productsPanel.evaluate((node) =>
        Number.parseFloat(window.getComputedStyle(node).paddingBottom),
      ),
    ]);

  expect(Math.abs(controlsPaddingBottom - productsPaddingBottom)).toBeLessThan(0.5);
  expect(Math.abs(casePaddingBottom - productsPaddingBottom)).toBeLessThan(0.5);

  await page.reload();
  await page.waitForURL("**/spin/compose");
  await expect(page.getByTestId("selected-count")).toHaveText("20", {
    timeout: 15000,
  });

  const [controlsBoxAfterReload, productsBoxAfterReload] = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
  ]);

  expect(controlsBoxAfterReload).not.toBeNull();
  expect(productsBoxAfterReload).not.toBeNull();
  expect(
    Math.abs(
      (controlsBoxAfterReload?.height ?? 0) - (productsBoxAfterReload?.height ?? 0),
    ),
  ).toBeLessThan(3);
  expect(
    Math.abs(
      (controlsBoxAfterReload?.width ?? 0) - (productsBoxAfterReload?.width ?? 0),
    ),
  ).toBeLessThan(1);

  await page.waitForTimeout(600);
  const [controlsWidthSecondReloadSettled, productsWidthSecondReloadSettled] =
    await Promise.all([controlsPanel.boundingBox(), productsPanel.boundingBox()]);

  expect(controlsWidthSecondReloadSettled).not.toBeNull();
  expect(productsWidthSecondReloadSettled).not.toBeNull();
  expect(
    Math.abs(
      (controlsWidthSecondReloadSettled?.width ?? 0) -
        (controlsBoxAfterReload?.width ?? 0),
    ),
  ).toBeLessThan(1);
  expect(
    Math.abs(
      (productsWidthSecondReloadSettled?.width ?? 0) -
        (productsBoxAfterReload?.width ?? 0),
    ),
  ).toBeLessThan(1);
});

test("spin compose mobile keeps viewport stable when spin starts", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockLogin(page, "/spin/compose");

  const ids = await loadCatalogIds(page, 2);
  const selectedItems = ids.slice(0, 2).map((id, index) => ({
    id: `selection-${index + 1}`,
    productId: id,
  }));

  await seedSpinState(page, selectedItems);
  await expect(page.getByTestId("selected-count")).toHaveText("2", {
    timeout: 15000,
  });

  await page.getByTestId("spin-activate-codes-button").click();
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible();
  await expect(page.getByTestId("spin-submit-button")).toBeEnabled();

  const spinSubmitButton = page.getByTestId("spin-submit-button");
  await spinSubmitButton.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const button = document.querySelector(
      "[data-testid='spin-submit-button']",
    ) as HTMLElement | null;
    if (!button) {
      return;
    }
    window.scrollBy({ top: button.getBoundingClientRect().top - 8, behavior: "auto" });
  });

  const beforeScrollY = await page.evaluate(() => window.scrollY);
  const beforeButtonBox = await spinSubmitButton.boundingBox();
  expect(beforeButtonBox).not.toBeNull();
  const beforeButtonTop = beforeButtonBox?.y ?? 0;
  const beforeUrl = page.url();

  await spinSubmitButton.click();
  await page.waitForTimeout(700);
  if (page.url() !== beforeUrl) {
    await page.waitForURL("**/spin/compose");
  }

  const afterScrollY = await page.evaluate(() => window.scrollY);
  expect(Math.abs(afterScrollY - beforeScrollY)).toBeLessThan(450);

  const afterButtonBox = await spinSubmitButton.boundingBox();
  expect(afterButtonBox).not.toBeNull();
  expect(Math.abs((afterButtonBox?.y ?? beforeButtonTop) - beforeButtonTop)).toBeLessThan(450);
});

test("spin compose desktop keeps panel widths stable during spin", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockLogin(page, "/spin/compose");

  const ids = await loadCatalogIds(page);
  const selectedItems = buildSelections(ids, 20);

  await seedSpinState(page, selectedItems, { locale: "en" });
  await topupWallet(page);
  await page.getByTestId("spin-activate-codes-button").click();
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible();
  await expect(page.getByTestId("spin-submit-button")).toBeEnabled();

  const controlsPanel = page.getByTestId("spin-controls-panel");
  const productsPanel = page.getByTestId("spin-products-panel");
  const caseSection = page.getByTestId("spin-case-section");
  const controlsSection = page.getByTestId("spin-controls-section");

  const before = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    caseSection.boundingBox(),
    controlsSection.boundingBox(),
  ]);

  expect(before[0]).not.toBeNull();
  expect(before[1]).not.toBeNull();
  expect(before[2]).not.toBeNull();
  expect(before[3]).not.toBeNull();

  await page.getByTestId("spin-submit-button").click();
  await page.waitForTimeout(350);

  const during = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    caseSection.boundingBox(),
    controlsSection.boundingBox(),
  ]);

  expect(during[0]).not.toBeNull();
  expect(during[1]).not.toBeNull();
  expect(during[2]).not.toBeNull();
  expect(during[3]).not.toBeNull();

  expect(Math.abs((during[0]?.width ?? 0) - (before[0]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((during[1]?.width ?? 0) - (before[1]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((during[2]?.width ?? 0) - (before[2]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((during[3]?.width ?? 0) - (before[3]?.width ?? 0))).toBeLessThan(1);
});

test("spin compose keeps panel widths stable when switching locale to english", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await mockLogin(page, "/spin/compose");

  const ids = await loadCatalogIds(page);
  const selectedItems = buildSelections(ids, 10);

  await seedSpinState(page, selectedItems, { locale: "ru" });
  await page.getByTestId("spin-activate-codes-button").click();
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible();

  const controlsPanel = page.getByTestId("spin-controls-panel");
  const productsPanel = page.getByTestId("spin-products-panel");
  const caseSection = page.getByTestId("spin-case-section");
  const controlsSection = page.getByTestId("spin-controls-section");

  const before = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    caseSection.boundingBox(),
    controlsSection.boundingBox(),
  ]);

  await switchLocale(page, "English", "en");
  await expect(page.getByTestId("spin-submit-button")).toContainText("Spin");
  await page.waitForTimeout(300);

  const afterSwitch = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    caseSection.boundingBox(),
    controlsSection.boundingBox(),
  ]);

  expect(Math.abs((afterSwitch[0]?.width ?? 0) - (before[0]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((afterSwitch[1]?.width ?? 0) - (before[1]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((afterSwitch[2]?.width ?? 0) - (before[2]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((afterSwitch[3]?.width ?? 0) - (before[3]?.width ?? 0))).toBeLessThan(1);

  await page.reload();
  await page.waitForURL("**/spin/compose");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByTestId("spin-quote-final-price")).toBeVisible();

  const afterReload = await Promise.all([
    controlsPanel.boundingBox(),
    productsPanel.boundingBox(),
    caseSection.boundingBox(),
    controlsSection.boundingBox(),
  ]);

  expect(Math.abs((afterReload[0]?.width ?? 0) - (before[0]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((afterReload[1]?.width ?? 0) - (before[1]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((afterReload[2]?.width ?? 0) - (before[2]?.width ?? 0))).toBeLessThan(1);
  expect(Math.abs((afterReload[3]?.width ?? 0) - (before[3]?.width ?? 0))).toBeLessThan(1);
});

test("spin compose shows rotating tips panel under controls", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockLogin(page, "/spin/compose");

  const tipPanel = page.getByTestId("spin-tip-panel");
  await expect(tipPanel).toBeVisible();
  await expect(tipPanel).toContainText("TIP");
});
