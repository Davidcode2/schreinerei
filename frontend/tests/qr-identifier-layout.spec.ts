import { expect, test } from '@playwright/test'

const qrCode = `DEMO-MAT-002-${'a'.repeat(100)}`

for (const width of [320, 1685]) {
  test(`material QR identifier stays inside its card at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      localStorage.setItem('auth-storage', JSON.stringify({
        state: {
          user: { id: 'user-1', name: 'Test', role: 'mitarbeiter', tenant_id: 'tenant-1' },
          tokens: { access_token: 'test-token' },
          isAuthenticated: true,
        },
        version: 0,
      }))
    })
    await page.route('**/api/v1/**', async (route) => {
      const path = new URL(route.request().url()).pathname
      const body = path.endsWith('/inventory/materials/mat-123')
        ? {
            id: 'mat-123', name: 'Testmaterial', unit: 'Stück', quantity: 12,
            min_quantity: 20, location: 'Regal A', qr_code: qrCode,
            is_low_stock: true, can_expire: false, expiry_batches: [],
          }
        : path.endsWith('/preferences') ? { active_site_id: null } : []
      await route.fulfill({ json: body })
    })

    await page.goto('/inventory/mat-123')
    const value = page.getByText(qrCode, { exact: true })
    await expect(value).toBeVisible()
    const card = page.locator('div.rounded-xl.border').filter({ hasText: 'QR-Code' }).first()
    const bounds = await value.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return [...range.getClientRects()].map(({ left, right }) => ({ left, right }))
    })
    const cardBox = await card.boundingBox()
    expect(cardBox).not.toBeNull()
    expect(bounds.length).toBeGreaterThan(1)
    for (const line of bounds) {
      expect(line.left).toBeGreaterThanOrEqual(cardBox!.x)
      expect(line.right).toBeLessThanOrEqual(cardBox!.x + cardBox!.width)
    }
  })
}
