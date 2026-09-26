import { test, expect } from '@playwright/test';

// Gap tests for Tooltip — Session 10 triage
// Covers survived mutants #1 and #4

test.describe('Tooltip (gap tests)', () => {

  // GAP — Mutant #1: number changed (line 14)
  // delay = 200 → delay = 201
  // Story: "Delay defaults to 200ms"
  // The existing test for "Delay defaults to 200ms" is test.fixme().
  // Uses 'defaultDelay' fixture (no delay prop), so the component uses its built-in default.
  test('Delay defaults to 200ms', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.goto('/?component=Tooltip&variant=defaultDelay');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
    await page.locator('[data-testid="tooltip-wrapper"]').hover();
    // At 199ms the tooltip must not yet be visible
    await page.clock.runFor(199);
    await expect(page.locator('[data-testid="tooltip-content"]')).toHaveCount(0);
    // At 200ms (total 199+1 = 200ms) the tooltip must appear
    await page.clock.runFor(1);
    await expect(page.locator('[data-testid="tooltip-content"]').first()).toBeVisible();
  });

  // GAP — Mutant #4: state update skipped (line 23)
  // setTimeoutId(id) → no-op
  // Without storing the timeout ID, clearTimeout in handleMouseLeave always
  // receives null. A pending timer is never cancelled — if the user leaves before
  // the delay expires the tooltip still appears, violating story criterion
  // "Tooltip disappears on mouse leave".
  test('Pending timeout is cancelled when mouse leaves before delay expires', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    // 'delayed' fixture: delay=600ms
    await page.goto('/?component=Tooltip&variant=delayed');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));

    // Hover to start the timer
    await page.locator('[data-testid="tooltip-wrapper"]').hover();
    // Advance 300ms — half-way through the 600ms delay; tooltip should still be hidden
    await page.clock.runFor(300);
    await expect(page.locator('[data-testid="tooltip-content"]')).toHaveCount(0);

    // Mouse leaves before the delay expires
    const viewport = page.viewportSize()!;
    await page.mouse.move(viewport.width - 5, viewport.height - 5);

    // Advance well past the original deadline — tooltip must NOT appear
    await page.clock.runFor(400);
    await expect(page.locator('[data-testid="tooltip-content"]')).toHaveCount(0);
  });
});
