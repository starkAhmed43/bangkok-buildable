import { expect, test } from '@playwright/test';

test('page loads with map and tabs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Tile and style fetches can fail when the machine blocks the network.
  // The browser logs those as console errors, so skip network-failure messages.
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|net::|Failed to fetch/i.test(m.text())) {
      errors.push(m.text());
    }
  });

  await page.goto('./');
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
  for (const name of ['Site', 'Rules', 'Envelope', 'Designs']) {
    await expect(page.getByRole('tab', { name })).toBeVisible();
  }
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});

// Centre of a 40 m x 50 m plot inside a ย.10 area. The test hook exists only with ?test.
const CENTRE = [100.5588, 13.7354];
const dLng = 20 / (111320 * Math.cos((13.7354 * Math.PI) / 180));
const dLat = 25 / 110574;
export const RING = [
  [CENTRE[0] - dLng, CENTRE[1] - dLat],
  [CENTRE[0] + dLng, CENTRE[1] - dLat],
  [CENTRE[0] + dLng, CENTRE[1] + dLat],
  [CENTRE[0] - dLng, CENTRE[1] + dLat],
];

test('a plot shows zone, area and a FAR check', async ({ page }) => {
  await page.goto('./?test');
  await page.waitForFunction(() => '__setPlot' in globalThis);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  const body = page.getByRole('tabpanel');
  await expect(body).toContainText('Zone ย.10');
  await expect(body).toContainText(/(1,9\d\d|2,0\d\d) m²/);
  await expect(body.locator('.check', { hasText: 'Floor area ratio' })).toBeVisible();
  await expect(body.locator('.frontage').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Rules' }).click();
  await expect(body.locator('.rule', { hasText: 'Height' }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Envelope' }).click();
  await expect(body.locator('.floors tbody tr').first()).toBeVisible();
  await page.waitForTimeout(2000);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
});

test('designs tab shows cards and a checklist', async ({ page }) => {
  await page.goto('./?test');
  await page.waitForFunction(() => '__setPlot' in globalThis);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  await page.getByRole('tab', { name: 'Designs' }).click();
  const body = page.getByRole('tabpanel');
  const cards = body.locator('.design-card');
  await expect(cards.nth(1)).toBeVisible({ timeout: 30000 });
  await expect(body.locator('.design-checks .check .mark').first()).toHaveText(/Pass|Fail/);
  const apply = body.getByRole('button', { name: 'Apply' }).first();
  if (await apply.isVisible()) await apply.click();
  await expect(cards.first()).toBeVisible();
  await page.waitForTimeout(2000);
  if (process.env.SHOT)
    await page.screenshot({ path: process.env.SHOT.replace('.png', '-designs.png') });
});
