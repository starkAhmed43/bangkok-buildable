import { expect, type Page, test } from '@playwright/test';

const mapReady = (page: Page) => page.waitForFunction(() => '__setPlot' in globalThis);
const setPlot = (page: Page, ring: number[][]) =>
  page.evaluate((r) => (globalThis as any).__setPlot(r), ring);

// 30 m squares from the ordinance and zone data (public/data). Both lie fully inside a ย.10 area.
// Victory Monument ordinance (2522) and the retail ordinance. The Suan Chitralada, Benchakitti
// and North-South areas are over 40 m away.
const VICTORY = [
  [100.539014, 13.766752],
  [100.539016, 13.767023],
  [100.538739, 13.767025],
  [100.538737, 13.766754],
];
// Inside the retail ordinance (2548) only. No other control area is within 40 m.
const NO_AREA = [
  [100.577939, 13.730096],
  [100.577941, 13.730367],
  [100.577663, 13.730369],
  [100.577662, 13.730098],
];

test('a plot in the Victory Monument area shows the special control callout', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  await setPlot(page, VICTORY);
  const body = page.getByRole('tabpanel');
  await expect(body).toContainText('Zone ย.10');
  const callout = page.locator('.callout', { hasText: 'Special control area' });
  await expect(callout).toHaveCount(1);
  await expect(callout).toHaveText(
    /Special control area: Victory Monument surroundings ordinance, B\.E\. 2522 \(ข้อบัญญัติฯรอบอนุสาวรีย์ชัยสมรภูมิ\)\. This area may have its own height or use limits\. The tool does not check them\. Check with the BMA\./,
  );
  await expect(callout).not.toContainText('พ.ศ.');
});

test('a plot outside every control area shows no callout', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  const loaded = page.waitForResponse(/ordinances\.geojson/);
  await setPlot(page, NO_AREA);
  const body = page.getByRole('tabpanel');
  await expect(body).toContainText('Zone ย.10');
  await loaded;
  // The page reads the file after this response, so wait for the retail line in a retail type.
  await body.getByLabel('Building type').selectOption('retail');
  await expect(
    page.getByText('The 2548 Bangkok ordinance on retail and wholesale buildings'),
  ).toHaveCount(1);
  await body.getByLabel('Building type').selectOption('condo');
  await expect(page.getByText('Special control area')).toHaveCount(0);
  await expect(page.getByText('ordinance on retail')).toHaveCount(0); // condominium
  await expect(page.getByText('control area data did not load')).toHaveCount(0);
});

test('the retail ordinance line shows for a retail or mixed-use building only', async ({
  page,
}) => {
  await page.goto('./?test');
  await mapReady(page);
  await setPlot(page, NO_AREA);
  const body = page.getByRole('tabpanel');
  const line = page.getByText('The 2548 Bangkok ordinance on retail and wholesale buildings');
  await body.getByLabel('Building type').selectOption('mixed');
  await expect(line).toHaveCount(1);
  await body.getByLabel('Building type').selectOption('retail');
  await expect(line).toHaveCount(1);
  await body.getByLabel('Building type').selectOption('hotel');
  await expect(line).toHaveCount(0);
});

test('a failed ordinance file shows a quiet note and keeps the result', async ({ page }) => {
  await page.route('**/data/ordinances.geojson', (route) => route.fulfill({ status: 500 }));
  await page.goto('./?test');
  await mapReady(page);
  await setPlot(page, VICTORY);
  await expect(page.getByText('control area data did not load')).toBeVisible();
  await expect(page.getByRole('tabpanel')).toContainText('Zone ย.10');
  await expect(page.getByText('Special control area:')).toHaveCount(0);
});
