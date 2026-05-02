import { expect, test, type Page } from '@playwright/test'

async function loginWithMockProvider(path: string, page: Page) {
  await page.goto(`/api/v1/auth/mock-login?provider=google&returnTo=${encodeURIComponent(path)}`, {
    waitUntil: 'domcontentloaded',
  })
  await expect(page.getByTestId('profile-menu-trigger')).toBeVisible({ timeout: 15000 })
}

test.describe('Header responsive layout', () => {
  test('keeps nav separated from controls around 930px', async ({ page }) => {
    await page.setViewportSize({ width: 930, height: 900 })
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const logo = page.getByTestId('header-logo-link')
    const nav = page.getByTestId('header-nav')
    const controls = page.getByTestId('header-controls')

    await expect(nav).toBeVisible()

    const [logoBox, navBox, controlsBox] = await Promise.all([
      logo.boundingBox(),
      nav.boundingBox(),
      controls.boundingBox(),
    ])

    expect(logoBox).not.toBeNull()
    expect(navBox).not.toBeNull()
    expect(controlsBox).not.toBeNull()

    expect(logoBox!.x + logoBox!.width).toBeLessThanOrEqual(navBox!.x - 4)
    expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(controlsBox!.x - 4)
  })

  test('stays vertically stable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const header = page.getByTestId('app-header')
    const logo = page.getByTestId('header-logo-link')
    const controls = page.getByTestId('header-controls')

    await expect(header).toBeVisible()
    await expect(logo).toBeVisible()
    await expect(controls).toBeVisible()

    const [beforeHeaderBox, beforeLogoBox, beforeControlsBox] = await Promise.all([
      header.boundingBox(),
      logo.boundingBox(),
      controls.boundingBox(),
    ])

    expect(beforeHeaderBox).not.toBeNull()
    expect(beforeLogoBox).not.toBeNull()
    expect(beforeControlsBox).not.toBeNull()

    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(250)
    await page.mouse.wheel(0, -600)
    await page.waitForTimeout(250)

    const [afterHeaderBox, afterLogoBox, afterControlsBox] = await Promise.all([
      header.boundingBox(),
      logo.boundingBox(),
      controls.boundingBox(),
    ])

    expect(afterHeaderBox).not.toBeNull()
    expect(afterLogoBox).not.toBeNull()
    expect(afterControlsBox).not.toBeNull()

    expect(Math.abs(afterHeaderBox!.y - beforeHeaderBox!.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(afterHeaderBox!.height - beforeHeaderBox!.height)).toBeLessThanOrEqual(1)
    expect(Math.abs(afterLogoBox!.y - afterControlsBox!.y)).toBeLessThanOrEqual(2)
  })

  test('keeps locale and theme controls aligned and width-stable across reload', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/', { waitUntil: 'domcontentloaded' })

    const localeControl = page.getByTestId('header-locale-control')
    const themeControl = page.getByTestId('header-theme-control')

    await expect(localeControl).toBeVisible()
    await expect(themeControl).toBeVisible()

    const [beforeLocaleBox, beforeThemeBox] = await Promise.all([
      localeControl.boundingBox(),
      themeControl.boundingBox(),
    ])

    expect(beforeLocaleBox).not.toBeNull()
    expect(beforeThemeBox).not.toBeNull()
    expect(Math.abs((beforeLocaleBox?.height ?? 0) - (beforeThemeBox?.height ?? 0))).toBeLessThanOrEqual(1)

    const beforeLocaleWidth = beforeLocaleBox?.width ?? 0
    const beforeThemeWidth = beforeThemeBox?.width ?? 0
    expect(beforeLocaleWidth).toBeGreaterThan(90)
    expect(beforeThemeWidth).toBeGreaterThan(90)

    await page.evaluate(() => {
      const htmlLocale = document.documentElement.lang
      const nextLocale = htmlLocale === 'en' ? 'ru' : 'en'
      localStorage.setItem('spinberry-locale', nextLocale)

      const currentTheme = localStorage.getItem('spinberry-theme-mode')
      const nextTheme = currentTheme === 'dark' ? 'light' : 'dark'
      localStorage.setItem('spinberry-theme-mode', nextTheme)
    })

    await page.reload()

    await expect(localeControl).toBeVisible()
    await expect(themeControl).toBeVisible()

    const [afterLocaleBox, afterThemeBox] = await Promise.all([
      localeControl.boundingBox(),
      themeControl.boundingBox(),
    ])

    expect(afterLocaleBox).not.toBeNull()
    expect(afterThemeBox).not.toBeNull()
    expect(Math.abs((afterLocaleBox?.width ?? 0) - beforeLocaleWidth)).toBeLessThanOrEqual(1)
    expect(Math.abs((afterThemeBox?.width ?? 0) - beforeThemeWidth)).toBeLessThanOrEqual(1)
    expect(Math.abs((afterLocaleBox?.y ?? 0) - (afterThemeBox?.y ?? 0))).toBeLessThanOrEqual(1)
  })

  test('keeps both headers visible when opening header dropdowns on back-header pages', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await loginWithMockProvider('/spin/compose', page)

    const appHeader = page.getByTestId('app-header')
    const secondaryHeader = page.getByTestId('spin-compose-secondary-header')
    await expect(appHeader).toBeVisible()
    await expect(secondaryHeader).toBeVisible()

    const dropdownTriggers = [
      page.getByTestId('header-locale-control'),
      page.getByTestId('header-theme-control'),
      page.getByTestId('notifications-bell'),
      page.getByTestId('profile-menu-trigger'),
    ]

    for (const trigger of dropdownTriggers) {
      await trigger.click()
      await expect(page.locator('[data-slot="dropdown-menu-content"]').last()).toBeVisible()
      await expect(appHeader).toBeVisible()
      await expect(secondaryHeader).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('[data-slot="dropdown-menu-content"]')).toHaveCount(0)
    }
  })
})
