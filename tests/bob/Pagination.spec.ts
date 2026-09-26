/**
 * Hand-written tests covering the 4 acceptance criteria that TestGenAI
 * could not assert automatically.
 *
 * Fixtures used:
 *   manyMiddle    — currentPage:10, totalPages:20  (ellipsis on both sides)
 *   manyNearStart — currentPage:2,  totalPages:20  (no left ellipsis)
 *   manyNearEnd   — currentPage:19, totalPages:20  (no right ellipsis)
 */
import { test, expect } from '@playwright/test';

// ---------------------------------------------------------------------------
// Helper: collect the visible text of every page-number button inside
// .page-numbers (excludes prev/next and the page-info span).
// We read them from the DOM so the test is tied to what the user actually sees.
// ---------------------------------------------------------------------------
async function visiblePageButtonTexts(page: import('@playwright/test').Page): Promise<string[]> {
  return page
    .locator('[data-testid^="page-"]:not([data-testid="page-info"])')
    .allInnerTexts();
}

test.describe('Pagination – hand-written gap tests', () => {
  // -------------------------------------------------------------------------
  // (a) Shows ellipsis (...) when pages are skipped
  // -------------------------------------------------------------------------
  test('Shows ellipsis (...) when pages are skipped', async ({ page }) => {
    // manyMiddle: page 10 of 20.
    // startPage = max(1, 10-2) = 8, endPage = min(20, 12) = 12.
    // Pages 2-7 are skipped on the left  → left ellipsis expected.
    // Pages 13-19 are skipped on the right → right ellipsis expected.
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    const ellipses = page.locator('.ellipsis');
    // There must be at least one ellipsis when pages are skipped.
    await expect(ellipses.first()).toBeVisible();
    await expect(ellipses.first()).toHaveText('...');

    // Both sides skipped → exactly two ellipses.
    await expect(ellipses).toHaveCount(2);
  });

  // -------------------------------------------------------------------------
  // (b) Always shows first and last page numbers
  // -------------------------------------------------------------------------
  test('Always shows first and last page numbers', async ({ page }) => {
    // manyMiddle: window is 8-12; pages 1 and 20 are outside the window.
    // The component must still render buttons for page 1 and page 20.
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    // Page 1 button is always present and shows "1".
    await expect(page.locator('[data-testid="page-1"]')).toBeVisible();
    await expect(page.locator('[data-testid="page-1"]')).toHaveText('1');

    // Last page button (page 20) is always present.
    await expect(page.locator('[data-testid="page-20"]')).toBeVisible();
    await expect(page.locator('[data-testid="page-20"]')).toHaveText('20');
  });

  // -------------------------------------------------------------------------
  // (c) Shows maximum of 5 page numbers plus ellipsis
  // -------------------------------------------------------------------------
  test('Shows maximum of 5 page numbers plus ellipsis', async ({ page }) => {
    // manyMiddle: window is 8,9,10,11,12 → exactly 5 core page buttons.
    // First (1) and last (20) are shown additionally, giving 7 total buttons.
    // The core window must never exceed 5 buttons.
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    const texts = await visiblePageButtonTexts(page);
    // texts = ['1', '8', '9', '10', '11', '12', '20']
    // Remove the always-shown first and last to isolate the core window.
    const withoutFirstLast = texts.filter(t => t !== '1' && t !== '20');
    // The core window must be at most 5.
    expect(withoutFirstLast.length).toBeLessThanOrEqual(5);
    // For this specific fixture (middle of 20) it must be exactly 5.
    expect(withoutFirstLast.length).toBe(5);

    // Ellipsis must also be present alongside the page numbers.
    await expect(page.locator('.ellipsis').first()).toBeVisible();
  });

  // -------------------------------------------------------------------------
  // (d) Page numbers centered around current page
  // -------------------------------------------------------------------------
  test('Page numbers centered around current page', async ({ page }) => {
    // manyMiddle: currentPage=10, window=8..12.
    // 10 is at index 2 (0-based) in [8,9,10,11,12] → exactly centered.
    // There are 2 pages before and 2 pages after the current page in the window.
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    const texts = await visiblePageButtonTexts(page);
    // texts includes '1' and '20' (always-shown); strip them to get the window.
    const windowTexts = texts.filter(t => t !== '1' && t !== '20').map(Number);
    // window should be [8, 9, 10, 11, 12]
    const currentPage = 10;
    const idx = windowTexts.indexOf(currentPage);
    // current page must be present in the window
    expect(idx).toBeGreaterThanOrEqual(0);
    // pages before the current page in the window
    const pagesBefore = windowTexts.slice(0, idx);
    // pages after the current page in the window
    const pagesAfter = windowTexts.slice(idx + 1);
    // must be symmetric: same count on each side
    expect(pagesBefore.length).toBe(pagesAfter.length);
    // and each side must be exactly floor(maxVisible / 2) = 2 pages
    expect(pagesBefore.length).toBe(2);
    expect(pagesAfter.length).toBe(2);
  });
});
