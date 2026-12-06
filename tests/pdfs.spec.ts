import { test, expect } from '@playwright/test';

test('PDFs page lists the November 2026 direct-outreach funding proposal', async ({ page }) => {
  await page.goto('pdfs/');
  await expect(page.getByRole('link', { name: 'Jump-Starting Verification via Direct Outreach' })).toHaveAttribute(
    'href',
    '/papers/direct-outreach-2026-11.pdf',
  );
});

const posters = [
  { title: 'Power-Grid Monitoring Can Detect Dark Compute', href: '/papers/techgov-2026-grid-monitoring-poster.pdf' },
  { title: 'Game Theory of Compute Verification', href: '/papers/techgov-2026-game-theory-poster.pdf' },
];

for (const { title, href } of posters) {
  test(`PDFs page lists the TechGov poster "${title}"`, async ({ page }) => {
    await page.goto('pdfs/');
    await expect(page.getByRole('link', { name: title })).toHaveAttribute('href', href);
  });

  test(`TechGov poster "${title}" is served as a PDF`, async ({ request }) => {
    const response = await request.get(href);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');
  });
}

test('/papers/ redirects to the PDFs page', async ({ page }) => {
  await page.goto('papers/');
  await expect(page).toHaveURL(/\/pdfs\/$/);
});

const resumes = [
  { title: 'Resume: Dan Parshall (1 page)', href: '/papers/parshall-resume-1page-2026-12-06.pdf' },
  { title: 'Resume: Dan Parshall (2 pages)', href: '/papers/parshall-resume-2page-2026-12.pdf' },
];

for (const { title, href } of resumes) {
  test(`PDFs page lists "${title}"`, async ({ page }) => {
    await page.goto('pdfs/');
    await expect(page.getByRole('link', { name: title })).toHaveAttribute('href', href);
  });
}

test('PDFs page lists the Arms Control for AI slide deck', async ({ page }) => {
  await page.goto('pdfs/');
  await expect(page.getByRole('link', { name: 'Arms Control for AI (Slides)' })).toHaveAttribute(
    'href',
    '/slides/arms-control/arms-control-for-ai.pdf',
  );
});
