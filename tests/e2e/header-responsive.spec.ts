import { expect, test } from '@playwright/test'

test.describe('Header responsive layout', () => {
  test('keeps nav separated from controls around 930px', async ({ page }) => {
    await page.setViewportSize({ width: 930, height: 900 })
    await page.goto('/')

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
    await page.goto('/')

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
})
