import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// In zero-sudoku, the first footnote is plain text and the last contains a link.
const POST = 'blog/zero-sudoku/';
const plainRef = (page: Page) => page.locator('#user-content-fnref-insane');
const linkRef = (page: Page) => page.locator('#user-content-fnref-reading');
const popup = (page: Page) => page.getByRole('note', { name: 'Footnote' });

test.beforeEach(async ({ page }) => {
  await page.goto(POST);
});

test('hovering a footnote number shows the note without leaving the spot', async ({ page }) => {
  await plainRef(page).hover();
  await expect(popup(page)).toContainText('homomorphic encryption');
  await expect(popup(page)).not.toContainText('↩');
  await expect(page).not.toHaveURL(/#/);
});

test('the pointer can move into the popup to reach a link, and leaving closes it', async ({ page }) => {
  await linkRef(page).hover();
  const link = popup(page).getByRole('link', { name: /illustrated primer/ });
  await link.hover();
  // Longer than the closing delay, so a popup that ignores the pointer would be gone.
  await page.waitForTimeout(600);
  await expect(link).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(popup(page)).toBeHidden();
});

test('Escape closes the popup', async ({ page }) => {
  await plainRef(page).hover();
  await expect(popup(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popup(page)).toBeHidden();
});

test('tabbing to a footnote number shows the note, and tabbing on moves to the next one', async ({ page }) => {
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    if (await plainRef(page).evaluate((el) => el === document.activeElement)) break;
  }
  await expect(plainRef(page)).toBeFocused();
  await expect(popup(page)).toContainText('homomorphic encryption');
  await page.keyboard.press('Tab');
  await expect(popup(page)).toContainText('Joker');
});

test('clicking with a mouse still jumps to the note', async ({ page }) => {
  await plainRef(page).hover();
  await expect(popup(page)).toBeVisible();
  await plainRef(page).click();
  await expect(page).toHaveURL(/#user-content-fn-insane$/);
  await expect(popup(page)).toBeHidden();
});

test('page with an open popup has no accessibility violations', async ({ page }) => {
  await linkRef(page).hover();
  await expect(popup(page)).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

// The first note in biggest-bet-in-history is a long paragraph (about 940 characters).
for (const [device, viewport] of [
  ['a laptop', { width: 1440, height: 800 }],
  ['a phone', { width: 375, height: 667 }],
] as const) {
  test(`a paragraph-length note shows in full, without scrolling, on ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('blog/biggest-bet-in-history/');
    await page.locator('[data-footnote-ref]').first().hover();
    await expect(popup(page)).toBeInViewport({ ratio: 1 });
    const hidden = await popup(page).evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(hidden).toBeLessThanOrEqual(1);
  });
}

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 } });

  test('first tap shows the note on screen, second tap jumps to it', async ({ page }) => {
    await plainRef(page).tap();
    await expect(popup(page)).toBeInViewport({ ratio: 1 });
    await expect(page).not.toHaveURL(/#/);
    await plainRef(page).tap();
    await expect(page).toHaveURL(/#user-content-fn-insane$/);
    await expect(popup(page)).toBeHidden();
  });

  test('tapping elsewhere closes the popup', async ({ page }) => {
    await plainRef(page).tap();
    await expect(popup(page)).toBeVisible();
    await page.locator('h1').first().tap();
    await expect(popup(page)).toBeHidden();
  });
});
