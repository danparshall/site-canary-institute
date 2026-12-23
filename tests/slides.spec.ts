import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// The dev server doesn't resolve folder URLs under public/ (GitHub Pages does),
// so the deck is opened by its index.html here.
test('slides menu links to the game theory deck, and the arrow key advances it', async ({ page }) => {
  await page.goto('slides/index.html');
  await expect(page.getByRole('link', { name: 'Game theory of compute verification' }))
    .toHaveAttribute('href', 'game-theory/');
  await page.goto('slides/game-theory/index.html');
  await expect(page.getByRole('heading', { name: 'Game theory of compute verification' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Verification makes a pause rational' })).toBeVisible();
});

test('game theory deck PDF is served', async ({ request }) => {
  const response = await request.get('slides/game-theory/game-theory.pdf');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('application/pdf');
});

for (const path of ['slides/index.html', 'slides/game-theory/index.html']) {
  test(`/${path} passes accessibility checks`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
