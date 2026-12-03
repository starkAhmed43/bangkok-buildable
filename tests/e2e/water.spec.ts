import { expect, test } from '@playwright/test';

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

test('a water edge adds a Rules row and can be removed', async ({ page }) => {
  await page.goto('./?test');
  await page.waitForFunction(() => '__setPlot' in globalThis);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  const body = page.getByRole('tabpanel');
  await expect(body.locator('.check', { hasText: 'Floor area ratio' })).toBeVisible({
    timeout: 30000,
  });
  await expect(body).toContainText('The tool cannot find canals by itself.');
  await body.getByLabel('Add a water edge').selectOption('0');
  await expect(body.getByLabel('Water width of edge 1 in metres')).toHaveValue('5');
  await page.getByRole('tab', { name: 'Rules' }).click();
  const row = body.locator('.rule', { hasText: 'Water setback' });
  await expect(row).toBeVisible({ timeout: 30000 });
  await expect(row).toContainText('edge 1');
  await expect(row).toContainText('MR 55 ข้อ 42');
  await expect(row).toContainText('3 m from the plot edge');

  await page.getByRole('tab', { name: 'Site' }).click();
  await body.getByLabel('Water type of edge 1').selectOption('large');
  await page.getByRole('tab', { name: 'Rules' }).click();
  await expect(body.locator('.rule', { hasText: 'Water setback, lake' })).toContainText(
    '12 m from the plot edge',
  );

  await page.getByRole('tab', { name: 'Site' }).click();
  await body.getByRole('button', { name: 'Remove water edge 1' }).click();
  await page.getByRole('tab', { name: 'Rules' }).click();
  await expect(body.locator('.rule', { hasText: 'Water setback' })).toHaveCount(0);
});

test('a note says when a plot change removes a water edge, and clears when one is added', async ({
  page,
}) => {
  await page.goto('./?test');
  await page.waitForFunction(() => '__setPlot' in globalThis);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  const body = page.getByRole('tabpanel');
  await expect(body.locator('.check', { hasText: 'Floor area ratio' })).toBeVisible({
    timeout: 30000,
  });
  const note = body.getByText('A water edge was removed because the plot changed.');
  await body.getByLabel('Add a water edge').selectOption('0');
  await page.evaluate(
    (ring) => (globalThis as any).__setPlot([ring[2], ring[3], [ring[3][0], ring[3][1] + 0.0003]]),
    RING,
  );
  await expect(note).toBeVisible({ timeout: 30000 });
  await expect(body.getByRole('status')).toContainText('Add it again');
  await body.getByLabel('Add a water edge').selectOption('0');
  await expect(note).toHaveCount(0);
});
