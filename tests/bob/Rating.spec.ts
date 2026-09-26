import { test, expect } from '@playwright/test';
import { callNames, callArgs } from './_helpers.js';

// Bob-authored gap tests for Rating component
// Targeting survived mutants: 3 (readOnly guard), 6 (onChange argument), 14 & 15 (label rendering)

test.describe('Rating – gap tests', () => {
  // GAP: mutant 3 – guard removed in handleClick (readOnly path)
  // Story criterion: "A read-only Rating cannot be clicked and does not fire onChange"
  // readonly fixture: value=4, readOnly=true, no onChange spy.
  // With guard removed, clicking star-1 would call setValue(1), visually un-filling stars 2-4.
  // We assert both: no onChange call AND the displayed value text unchanged (stays "4 / 5").
  test('A read-only Rating cannot be clicked and does not fire onChange', async ({ page }) => {
    await page.goto('/?component=Rating&variant=readonly');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Record the initial displayed value
    const ratingValue = page.locator('[data-testid="rating-value"]');
    await expect(ratingValue).toHaveText('4 / 5');
    // Stars are not natively disabled in readOnly mode — force-click to bypass pointer-events
    await page.locator('[data-testid="rating-star-1"]').click({ force: true });
    // State must not have changed (guard still suppresses setValue)
    await expect(ratingValue).toHaveText('4 / 5');
    // No onChange should have fired (readonly fixture has no spy, but assert defensively)
    expect(await callNames(page)).not.toContain('onChange');
  });

  // GAP: mutant 6 – onChange called with undefined instead of the star number
  // Story criterion: "Clicking a star selects that rating and calls the onChange callback with the numeric value"
  test('onChange is called with the correct numeric star value', async ({ page }) => {
    await page.goto('/?component=Rating&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Click the 3rd star (data-testid="rating-star-3")
    await page.locator('[data-testid="rating-star-3"]').click();
    const args = await callArgs(page, 'onChange');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe(3);
  });

  // GAP: mutants 14 & 15 – label condition inverted / label text dropped
  // Story criterion: "The component renders a visible label text identifying the rating group"
  test('The component renders a visible label text identifying the rating group', async ({ page }) => {
    await page.goto('/?component=Rating&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // The label span must be present and contain non-empty text
    const labelEl = page.locator('[data-testid="rating-label"]');
    await expect(labelEl).toBeVisible();
    await expect(labelEl).not.toHaveText('');
  });
});
