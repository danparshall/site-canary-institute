import { test, expect } from '@playwright/test';

// seeing-the-future has two places with back-to-back footnote references
// ([^cdc][^trump] and [^harris][^wsj]) and many single ones.
test('adjacent footnote references are separated by a superscript comma', async ({ page }) => {
  await page.goto('blog/seeing-the-future/');
  for (const [first, second] of [['cdc', 'trump'], ['harris', 'wsj']]) {
    const sep = page.locator(`sup:has(#user-content-fnref-${first}) + sup.fn-sep`);
    await expect(sep).toHaveText(',');
    await expect(sep.locator('+ sup a')).toHaveAttribute('id', `user-content-fnref-${second}`);
  }
});

test('footnote references separated by text get no comma', async ({ page }) => {
  await page.goto('blog/seeing-the-future/');
  await expect(page.locator('sup.fn-sep')).toHaveCount(2);
});
