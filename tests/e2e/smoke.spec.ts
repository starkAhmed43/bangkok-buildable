import { gzipSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { SAMPLE_PLOTS } from '../../src/data/samples';

/** Save a screenshot when SHOT is set. SHOT=/x/a.png writes /x/a-<name>.png. */
const shot = async (page: Page, name: string) => {
  if (process.env.SHOT)
    await page.screenshot({ path: process.env.SHOT.replace('.png', `-${name}.png`) });
};

const mapReady = (page: Page) => page.waitForFunction(() => '__setPlot' in globalThis);

/** Serious and critical axe violations. The map is third-party code, so it is skipped. */
const violations = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).exclude('.map').analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
};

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
  await expect(page.getByRole('heading', { name: 'Bangkok Buildable' })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
});

test('start screen offers a draw button and the sample plots', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  const body = page.getByRole('tabpanel');
  await expect(body.getByRole('button', { name: 'Draw plot' })).toBeVisible();
  for (const s of SAMPLE_PLOTS)
    await expect(body.getByRole('button', { name: s.name })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.waitForTimeout(1000);
  await shot(page, 'start');
});

test('first load stays under 1.5 MB gzipped before the map shows', async ({ page }) => {
  let bytes = 0;
  let counting = true;
  const pending: Promise<void>[] = [];
  page.on('response', (res) => {
    // Tiles and the style come from other hosts and do not count.
    if (!counting || !res.url().startsWith('http://localhost:4173')) return;
    pending.push(
      res.body().then(
        (b) => {
          bytes += gzipSync(b).length;
        },
        () => undefined,
      ),
    );
  });
  await page.goto('./?test');
  await mapReady(page);
  counting = false;
  await Promise.all(pending);
  console.log(`first load: ${(bytes / 1024).toFixed(0)} kB gzipped`);
  expect(bytes).toBeLessThan(1.5 * 1024 * 1024);
});

test('a sample plot button loads the plot and sets the building type', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  const body = page.getByRole('tabpanel');
  const sample = SAMPLE_PLOTS[0];
  await body.getByRole('button', { name: sample.name }).click();
  await expect(body).toContainText('Zone', { timeout: 30000 });
  await expect(body.getByLabel('Building type')).toHaveValue(sample.buildingType);
  await expect(body.locator('.check').first()).toBeVisible({ timeout: 30000 });
  expect(await violations(page)).toEqual([]);
  await page.getByRole('tab', { name: 'Designs' }).click();
  await expect(body.locator('.design-card').first()).toBeVisible({ timeout: 30000 });
  expect(await violations(page)).toEqual([]);
  await page.waitForTimeout(2500);
  await shot(page, 'designs');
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
  await mapReady(page);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  const body = page.getByRole('tabpanel');
  await expect(body).toContainText('Zone ย.10');
  await expect(body).toContainText(/(1,9\d\d|2,0\d\d) m²/);
  await expect(body.locator('.check', { hasText: 'Floor area ratio' })).toBeVisible();
  await expect(body.locator('.frontage').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Rules' }).click();
  await expect(body.locator('.rule', { hasText: 'Height' }).first()).toBeVisible();
  await body
    .getByRole('button', { name: /^About / })
    .first()
    .click();
  await expect(page.locator('.tip')).toContainText(/[฀-๿]/);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Envelope' }).click();
  await expect(body.locator('.floors tbody tr').first()).toBeVisible();
});

test('designs tab shows cards and a checklist', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  await page.getByRole('tab', { name: 'Designs' }).click();
  const body = page.getByRole('tabpanel');
  const cards = body.locator('.design-card');
  await expect(cards.nth(1)).toBeVisible({ timeout: 30000 });
  await expect(body.locator('.checks .check .mark').first()).toHaveText(/Pass|Fail/);
  const apply = body.getByRole('button', { name: /^Apply:/ }).first();
  if (await apply.isVisible()) await apply.click();
  await expect(cards.first()).toBeVisible();
});

test('shadows build the nearby buildings without an error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./?test');
  await mapReady(page);
  const body = page.getByRole('tabpanel');
  await body.getByRole('button', { name: SAMPLE_PLOTS[0].name }).click();
  await expect(body.locator('.check').first()).toBeVisible({ timeout: 30000 });
  await page.getByRole('tab', { name: 'Envelope' }).click();
  await body.getByLabel('Show shadows').check();
  await page.waitForFunction(() => ((globalThis as any).__contextMeshes ?? 0) > 0, null, {
    timeout: 30000,
  });
  await expect(body.locator('.callout.warn')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('the sheet opens and leaves the map controls free', async ({ page }) => {
    await page.goto('./?test');
    await mapReady(page);
    const panel = page.locator('.panel');
    const handle = page.getByRole('button', { name: /^Panel height/ });
    await expect(handle).toBeVisible();
    for (const name of ['Site', 'Rules', 'Envelope', 'Designs']) {
      await expect(page.getByRole('tab', { name })).toBeVisible();
    }
    const top = (await panel.boundingBox())!.y;
    const controls = (await page.locator('.maplibregl-ctrl-top-left').boundingBox())!;
    expect(controls.y + controls.height).toBeLessThan(top);
    const attribution = await page.locator('.maplibregl-ctrl-bottom-right').boundingBox();
    if (attribution) expect(attribution.y + attribution.height).toBeLessThanOrEqual(top + 1);
    await shot(page, 'phone-start');
    await page.getByRole('tabpanel').getByRole('button', { name: SAMPLE_PLOTS[0].name }).click();
    await expect(page.getByRole('tabpanel')).toContainText('Zone', { timeout: 30000 });
    await shot(page, 'phone-peek');
    // The first row of a new plot sits below the tabs, not under them.
    const tabsBottom = (await page.locator('.tabs').boundingBox())!;
    const draw = (await page.getByRole('button', { name: 'Draw again' }).boundingBox())!;
    expect(draw.y).toBeGreaterThanOrEqual(tabsBottom.y + tabsBottom.height - 1);
    await expect(page.locator('.status-chip')).toHaveCount(0, { timeout: 30000 });
    // The handle works as a tap target of 44 px or more. It steps through three heights.
    expect((await handle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await handle.click();
    await expect(panel).toHaveAttribute('data-sheet', 'middle');
    const middle = (await panel.boundingBox())!.y;
    expect(middle).toBeLessThan(top);
    await page.waitForTimeout(1500);
    await shot(page, 'phone-middle');
    await handle.click();
    await expect(panel).toHaveAttribute('data-sheet', 'full');
    expect((await panel.boundingBox())!.y).toBeLessThan(middle);
    await page.waitForTimeout(1000);
    await shot(page, 'phone');
  });
});

test('a plot with too many corners shows a message and no results', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  // A 40-corner zigzag on a 70 m plot. Every corner is more than 0.3 m off the line.
  const ring = Array.from({ length: 80 }, (_, i) => {
    const r = i % 2 ? 1 : 0.9;
    const a = (2 * Math.PI * i) / 80;
    return [
      CENTRE[0] + (r * 35 * Math.cos(a)) / 111320,
      CENTRE[1] + (r * 35 * Math.sin(a)) / 110574,
    ];
  });
  await page.evaluate((r) => (globalThis as any).__setPlot(r), ring);
  const body = page.getByRole('tabpanel');
  await expect(body).toContainText(/too many corners \(\d+\)\. Draw it with 60 or fewer\./);
  await expect(body.locator('.check')).toHaveCount(0);
});

test('the Site tab lists the data sources and the disclaimer', async ({ page }) => {
  await page.goto('./?test');
  await page.getByRole('button', { name: 'About the data' }).click();
  const body = page.getByRole('tabpanel');
  await expect(body).toContainText('Overture Maps Foundation (');
  await expect(body).toContainText('not legal advice');
});

test('a render error shows the fallback with a reload button', async ({ page }) => {
  await page.goto('./?test&crash');
  await expect(page.getByText('Something went wrong. Reload the page to try again.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
  await page.getByText('Details').click();
  await expect(page.getByText('Test crash')).toBeVisible();
});

test('a drawn circle of 30 corners 9 px apart keeps every corner', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  const map = (await page.locator('.map').boundingBox())!;
  const [cx, cy] = [map.x + map.width / 2, map.y + map.height / 2];
  const r = 43; // chord = 2 r sin(pi / 30) = 9 px, closer than the Terra Draw default of 40 px
  await page.getByRole('button', { name: 'Draw plot' }).click();
  await expect(page.getByText('Drawing. Click each corner')).toBeVisible();
  const corners = Array.from({ length: 30 }, (_, i): [number, number] => [
    cx + r * Math.cos((2 * Math.PI * i) / 30),
    cy + r * Math.sin((2 * Math.PI * i) / 30),
  ]);
  for (const [x, y] of corners) await page.mouse.click(x, y);
  await page.mouse.click(...corners[29]);
  const body = page.getByRole('tabpanel');
  // The Site tab lists the plot edges. A polygon that closed early would have only a few.
  await expect(body).toContainText(/Edge (2\d|30)\b/, {
    timeout: 30000,
  });
});

test('a road width accepts a comma and rejects letters and out of range values', async ({
  page,
}) => {
  await page.goto('./?test');
  await mapReady(page);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  const body = page.getByRole('tabpanel');
  const width = body.getByLabel(/Road width of edge/).first();
  await expect(width).toBeVisible({ timeout: 30000 });
  await width.fill('6,5');
  await expect(width).toHaveValue('6,5');
  await expect(body).not.toContainText('Enter the width');
  for (const bad of ['abc', '1e9']) {
    await width.fill(bad);
    await expect(body).toContainText('Enter the width as a number');
  }
  await width.fill('500');
  await expect(body).toContainText('Enter a width from 1 to 200 m');
  await width.fill('6,5');
  await page.getByRole('tab', { name: 'Rules' }).click();
  await expect(body.locator('.rule', { hasText: 'Road 6.5 m' }).first()).toBeVisible({
    timeout: 30000,
  });
});

test('a sample tapped before the map is ready opens when the map is ready', async ({ page }) => {
  await page.route('**/styles/positron', async (route) => {
    await new Promise((done) => setTimeout(done, 4000));
    await route.continue();
  });
  await page.goto('./?test');
  const body = page.getByRole('tabpanel');
  const sample = SAMPLE_PLOTS[2];
  const button = body.getByRole('button', { name: sample.name });
  await expect(button).toContainText('Loading map');
  await button.click();
  await expect(body).toContainText('Zone', { timeout: 60000 });
  await expect(body.getByLabel('Building type')).toHaveValue(sample.buildingType);
});

test('a plot outside ย.10 shows a preview callout on every tab', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  const [lng, lat] = [100.51376, 13.71925]; // inside a พ.5 area
  const [dx, dy] = [20 / 108000, 25 / 110574];
  await page.evaluate(
    (ring) => (globalThis as any).__setPlot(ring),
    [
      [lng - dx, lat - dy],
      [lng + dx, lat - dy],
      [lng + dx, lat + dy],
      [lng - dx, lat + dy],
    ],
  );
  for (const name of ['Site', 'Rules', 'Envelope', 'Designs']) {
    await page.getByRole('tab', { name }).click();
    await expect(page.getByText('Preview only. Only zone ย.10 is checked.')).toBeVisible({
      timeout: 30000,
    });
  }
});

test('Enter opens an info tip, which stays open until Escape', async ({ page }) => {
  await page.goto('./?test');
  await mapReady(page);
  await page.evaluate((ring) => (globalThis as any).__setPlot(ring), RING);
  await page.getByRole('tab', { name: 'Rules' }).click();
  const body = page.getByRole('tabpanel');
  const about = body.getByRole('button', { name: /^About / }).first();
  await expect(about).toBeVisible({ timeout: 30000 });
  await about.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tip')).toBeVisible();
  // The tip does not cover the tab bar.
  const [tip, tabs] = await Promise.all([
    page.locator('.tip').boundingBox(),
    page.locator('.tabs').boundingBox(),
  ]);
  expect(tip!.y).toBeGreaterThanOrEqual(tabs!.y + tabs!.height - 1);
  await page.waitForTimeout(800);
  await expect(page.locator('.tip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.tip')).toHaveCount(0);
});

test('the page has one main landmark, a footer and focus moves to the results after a sample', async ({
  page,
}) => {
  await page.goto('./?test');
  await mapReady(page);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.locator('footer')).toHaveCount(1);
  const body = page.getByRole('tabpanel');
  await body.getByRole('button', { name: SAMPLE_PLOTS[0].name }).click();
  await expect(page.getByRole('heading', { name: 'Plot results' })).toBeFocused();
  await expect(body.locator('.check').first()).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole('status').filter({ hasText: 'Envelope:' })).toHaveCount(1, {
    timeout: 30000,
  });
});

for (const [width, height] of [
  [390, 844],
  [320, 568],
]) {
  test.describe(`phone ${width} x ${height}`, () => {
    test.use({ viewport: { width, height } });
    test('the start screen shows Draw and the first sample at the peek height', async ({
      page,
    }) => {
      await page.goto('./?test');
      await mapReady(page);
      const body = page.getByRole('tabpanel');
      await expect(body.getByRole('button', { name: 'Draw plot' })).toBeInViewport({ ratio: 1 });
      await expect(body.getByRole('button', { name: SAMPLE_PLOTS[0].name })).toBeInViewport({
        ratio: 1,
      });
      // The subtitle keeps "zone ย.10." together, so the last line is never "ย.10." alone.
      expect(await page.locator('.panel-head p').textContent()).toContain('zone\u00a0ย.10.');
    });
  });
}
