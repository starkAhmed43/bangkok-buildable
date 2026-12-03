import { expect, type Page, test } from '@playwright/test';

// A 40 m x 50 m plot inside a ย.10 area. The test hook exists only with ?test.
const CENTRE = [100.5588, 13.7354];
const dLng = 20 / (111320 * Math.cos((13.7354 * Math.PI) / 180));
const dLat = 25 / 110574;
const RING = [
  [CENTRE[0] - dLng, CENTRE[1] - dLat],
  [CENTRE[0] + dLng, CENTRE[1] - dLat],
  [CENTRE[0] + dLng, CENTRE[1] + dLat],
  [CENTRE[0] - dLng, CENTRE[1] + dLat],
];

/** Load the plot and return the panel body. The plot has one road, on edge 0. */
async function withPlot(page: Page) {
  await page.goto('./?test');
  await page.waitForFunction(() => '__setPlot' in globalThis);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  const body = page.getByRole('tabpanel');
  await expect(body.locator('.check', { hasText: 'Floor area ratio' })).toBeVisible({
    timeout: 30000,
  });
  return body;
}

/** Load the plot, add a water edge on edge 0 and return the panel body. */
async function withWater(page: Page) {
  const body = await withPlot(page);
  await body.getByLabel('Add a water edge').selectOption('0');
  await page.getByRole('tab', { name: 'Rules' }).click();
  await expect(body.locator('.rule', { hasText: 'Water setback' })).toBeVisible({ timeout: 30000 });
  await page.getByRole('tab', { name: 'Site' }).click();
  return body;
}

test('hovering a water edge row highlights the edge and its plane, and leaving clears it', async ({
  page,
}) => {
  const body = await withWater(page);
  const map = page.locator('.map');
  await expect(map).toHaveAttribute('data-highlight', '');
  const row = body.locator('.frontage').last();
  await row.hover();
  await expect(map).toHaveAttribute('data-highlight', 'edge=0 water planes=setback-0');
  await page.mouse.move(5, 5);
  await expect(map).toHaveAttribute('data-highlight', '');
});

test('a road row highlights its edge without the water mark', async ({ page }) => {
  const body = await withPlot(page);
  await body.locator('.frontage').first().hover();
  await expect(page.locator('.map')).toHaveAttribute('data-highlight', 'edge=0 planes=setback-0');
});

test('keyboard focus highlights like hover, and blur clears it', async ({ page }) => {
  const body = await withWater(page);
  const map = page.locator('.map');
  await body.getByLabel('Water width of edge 1 in metres').focus();
  await expect(map).toHaveAttribute('data-highlight', 'edge=0 water planes=setback-0');
  await body.getByLabel('Water width of edge 1 in metres').blur();
  await expect(map).toHaveAttribute('data-highlight', '');
});

test('a Rules row shows its plane, a row with no plane shows nothing', async ({ page }) => {
  const body = await withWater(page);
  const map = page.locator('.map');
  await page.getByRole('tab', { name: 'Rules' }).click();
  await body.locator('.rule', { hasText: 'Water setback' }).hover();
  await expect(map).toHaveAttribute('data-highlight', 'edge=0 water planes=setback-0');
  await body.locator('.rule', { hasText: 'Floor area ratio' }).hover();
  await expect(map).toHaveAttribute('data-highlight', '');
});

test('the highlight clears on a tab change and when the plot is cleared', async ({ page }) => {
  const body = await withWater(page);
  const map = page.locator('.map');
  await body.getByLabel('Water width of edge 1 in metres').focus();
  await expect(map).toHaveAttribute('data-highlight', /planes=setback-0/);
  await page.getByRole('tab', { name: 'Envelope' }).click();
  await expect(map).toHaveAttribute('data-highlight', '');
  await body.locator('table.floors tbody tr').nth(1).hover();
  await expect(map).toHaveAttribute('data-highlight', 'slice=1');
  await page.getByRole('tab', { name: 'Site' }).click();
  await expect(map).toHaveAttribute('data-highlight', '');
  await body.locator('.frontage').last().hover();
  await expect(map).toHaveAttribute('data-highlight', /planes=setback-0/);
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(map).toHaveAttribute('data-highlight', '');
});

test('the map key names the zone and the turn gesture', async ({ page }) => {
  await page.goto('./?test');
  const key = page.locator('.map-key');
  await expect(key).toContainText('(very high density residential): checked in full');
  await expect(key).toContainText('Control + drag to turn or tilt the view');
});

test('a road row on a water edge highlights in water blue', async ({ page }) => {
  const body = await withWater(page);
  await body.locator('.frontage', { hasText: 'Edge 1:' }).hover();
  await expect(page.locator('.map')).toHaveAttribute(
    'data-highlight',
    'edge=0 water planes=setback-0',
  );
});

test('only a mouse pointer sets the highlight, a touch pointer does not', async ({ page }) => {
  const body = await withWater(page);
  const map = page.locator('.map');
  const row = body.locator('.frontage').last();
  await row.dispatchEvent('pointerover', { pointerType: 'touch', bubbles: true });
  await expect(map).toHaveAttribute('data-highlight', '');
  await row.dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
  await expect(map).toHaveAttribute('data-highlight', 'edge=0 water planes=setback-0');
  // A mouse leave keeps the highlight while focus is inside the row.
  await body.getByLabel('Water width of edge 1 in metres').focus();
  await row.dispatchEvent('pointerout', { pointerType: 'mouse', bubbles: true });
  await expect(map).toHaveAttribute('data-highlight', 'edge=0 water planes=setback-0');
});

test('an Envelope floor button highlights its floor on focus', async ({ page }) => {
  const body = await withWater(page);
  await page.getByRole('tab', { name: 'Envelope' }).click();
  const button = body.getByRole('button', { name: 'Show floor 2 on the map' });
  await button.focus();
  await expect(page.locator('.map')).toHaveAttribute('data-highlight', 'slice=1');
  await button.blur();
  await expect(page.locator('.map')).toHaveAttribute('data-highlight', '');
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('the map key shows only at the low sheet height', async ({ page }) => {
    await page.goto('./?test');
    const key = page.locator('.map-key');
    const handle = page.getByRole('button', { name: /^Panel height/ });
    await expect(key).toBeVisible();
    await handle.click();
    await expect(page.locator('.panel')).toHaveAttribute('data-sheet', 'middle');
    await expect(key).toBeHidden();
    await handle.click();
    await expect(page.locator('.panel')).toHaveAttribute('data-sheet', 'full');
    await expect(key).toBeHidden();
  });
});
