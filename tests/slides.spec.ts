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

for (const deck of ['arms-control', 'compute-verification', 'game-theory']) {
  test(`${deck}: talk track follows the slide, and N hides it`, async ({ page }) => {
    await page.goto(`slides/${deck}/index.html`);
    const panel = page.getByRole('complementary', { name: 'Talk track' });
    await expect(panel).toBeVisible();
    const first = await panel.innerText();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => panel.innerText()).not.toBe(first);
    await page.keyboard.press('n');
    await expect(panel).toBeHidden();
  });

  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    test(`${deck}: talk track does not cover the slide at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(`slides/${deck}/index.html`);
      const panel = (await page.getByRole('complementary', { name: 'Talk track' }).boundingBox())!;
      const slide = (await page.locator('.slide.active').boundingBox())!;
      const beside = slide.x + slide.width <= panel.x + 1;
      const above = slide.y + slide.height <= panel.y + 1;
      expect(beside || above).toBe(true);
    });
  }
}

for (const path of ['slides/index.html', 'slides/game-theory/index.html']) {
  test(`/${path} passes accessibility checks`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}
