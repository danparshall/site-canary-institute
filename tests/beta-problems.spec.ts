import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const pages = ['research/beta-problems/', 'research/beta-problems/how-it-was-made.html', 'research/beta-problems/references.html', 'research/beta-problems/problems/supply-01.html'];

async function expandAll(page: Page) {
  const button = page.getByRole('button', { name: 'Expand all' });
  if (await button.count()) await button.click();
}

async function openFirstArea(page: Page) {
  const area = page.locator('details.area').first();
  if (!(await area.count())) return;
  await area.locator('> summary').click();
  for (const row of await area.locator('tr.summary').all()) await row.click();
  await expect(area.locator('tr.detail').last()).toBeVisible();
}

for (const path of pages) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`/${path} passes accessibility checks in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await openFirstArea(page);
      const results = await new AxeBuilder({ page }).analyze();
      expect(results.violations).toEqual([]);
    });
  }

  test(`/${path} fits a phone screen`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(path);
    await expandAll(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('a problem opens in place and links to its own page', async ({ page }) => {
  await page.goto('research/beta-problems/');
  await expect(page).toHaveURL(/research\/beta-problems\/$/);
  const problem = page.locator('tbody.problem').first();
  await expect(problem).toBeHidden();
  await page.locator('table.overview a').first().click();
  await expect(problem).toBeVisible();
  const title = await problem.locator('.ptitle').innerText();
  const detail = problem.locator('tr.detail');
  await expect(detail).toBeHidden();
  await problem.locator('tr.summary').click();
  await expect(detail).toBeVisible();
  await detail.getByRole('link', { name: /Full detail/ }).click();
  await expect(page.locator('h1')).toContainText(title);
});

test('the list is not advertised to search engines', async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  }
  await page.goto('research/');
  await expect(page.locator('a[href*="beta-problems"]')).toHaveCount(0);
});

test('a link to a problem on the list opens it', async ({ page }) => {
  await page.goto('research/beta-problems/#supply-01');
  await expect(page.locator('#supply-01 tr.detail')).toBeVisible();
});

test('expand all opens every area and problem', async ({ page }) => {
  await page.goto('research/beta-problems/');
  await page.getByRole('button', { name: 'Expand all' }).click();
  await expect(page.locator('details.area:not([open])')).toHaveCount(0);
  await expect(page.locator('tr.detail').last()).toBeVisible();
});

test('every link between the pages leads to a page and an entry that exist', () => {
  const root = join(process.cwd(), 'public/research/beta-problems');
  const files = readdirSync(root, { recursive: true, encoding: 'utf-8' }).filter((name) => name.endsWith('.html'));
  const broken: string[] = [];
  for (const file of files) {
    const text = readFileSync(join(root, file), 'utf-8');
    for (const [, href] of text.matchAll(/href='([^']*)'/g)) {
      if (/^(https?:|\.\.\/open-problems\/)/.test(href)) continue;
      const [path, id] = href.split('#');
      const target = path ? join(root, dirname(file), path) : join(root, file);
      if (!existsSync(target) || (id && !readFileSync(target, 'utf-8').includes(`id='${id}'`))) broken.push(`${file}: ${href}`);
    }
  }
  expect(files.length).toBeGreaterThan(2);
  expect(broken).toEqual([]);
});
