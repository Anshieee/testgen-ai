import { test, expect } from '@playwright/test';
import { callArgs } from './_helpers.js';

// GAP tests for Pagination — killing survived mutants not caught by tests/e2e/Pagination.spec.ts

test.describe('Pagination (bob gap tests)', () => {

  // Kills mutant 8: maxVisible changed from 5 to 6.
  // Story criterion: "Shows maximum of 5 page numbers plus ellipsis"
  // manyMiddle: currentPage=10, totalPages=20 → window is pages 8-12 (5 buttons).
  // With maxVisible=6 the window would be 8-13 (6 buttons), so counting exactly 5 kills it.
  test('Shows maximum of 5 page number buttons in the sliding window', async ({ page }) => {
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Count buttons with class "page-number" (the windowed range, not overflow first/last buttons)
    await expect(page.locator('.page-number')).toHaveCount(5);
  });

  // Kills mutants 12 & 13: onClick handler removed / callback not called on the always-shown "1" button.
  // Story criterion: "Clicking page number navigates to that page" / "Always shows first and last page numbers"
  // manyMiddle has startPage=8 > 1, so the overflow "page-1" button renders.
  test('Clicking the always-shown first-page button calls onPageChange(1)', async ({ page }) => {
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="page-1"]')).toBeVisible();
    await page.locator('[data-testid="page-1"]').click();
    const args = await callArgs(page, 'onPageChange');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe(1);
  });

  // Kills mutant 15: ellipsis condition inverted (startPage > 2 → !(startPage > 2)).
  // Story criterion: "Shows ellipsis (...) when pages are skipped"
  // manyMiddle: startPage=8 > 2, so there must be EXACTLY 2 ellipsis spans
  // (one leading, one trailing). The mutation removes the leading one → only 1 remains.
  test('Shows ellipsis before the page window when startPage > 2', async ({ page }) => {
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Leading ellipsis sits immediately after the overflow page-1 button, before the window.
    // The overflow page-1 button has data-testid="page-1"; we assert that the element
    // right after it is the leading ellipsis span.
    // With manyMiddle both a leading AND trailing ellipsis are visible, so there are 2 total.
    await expect(page.locator('.ellipsis')).toHaveCount(2);
  });

  // Kills mutant 18: {page} dropped to {null} — page number buttons show no text.
  // Story criterion: "Shows page number buttons for navigation"
  // Use middle variant (page 3 of 5): page-3 button is in the window and is the active page.
  test('Page number buttons display their page number as text', async ({ page }) => {
    await page.goto('/?component=Pagination&variant=middle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // The active page button (page 3) must show the text "3"
    await expect(page.locator('[data-testid="page-3"]')).toHaveText('3');
    // A non-active page in the window must also show its number
    await expect(page.locator('[data-testid="page-2"]')).toHaveText('2');
  });

  // Kills mutant 19: {totalPages} dropped to {null} on the always-shown last-page button.
  // Story criterion: "Always shows first and last page numbers"
  // manyMiddle: endPage=12 < totalPages=20, so the overflow last-page button renders showing "20".
  test('Always-shown last-page button displays the total page number', async ({ page }) => {
    await page.goto('/?component=Pagination&variant=manyMiddle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="page-20"]').last()).toHaveText('20');
  });

});
