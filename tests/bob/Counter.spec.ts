import { test, expect } from '@playwright/test';

// GAP tests for Counter — targeting survived mutants not caught by tests/e2e/Counter.spec.ts.
// GAP: mutant #14 — disabled condition dropped on decrement button
//   before: disabled={disabled || atMin}
//   after:  disabled={atMin}
// The e2e suite only tests the `disabled` variant where initialValue=0=min,
// so atMin is already true and the button is disabled regardless.
// This spec uses the `disabledmid` variant (disabled=true, initialValue=5, min=0)
// where count > min, so only the `disabled` prop keeps the button disabled.

test.describe('Counter — gap coverage', () => {
  // Kills mutant #14: disabled condition dropped on decrement button
  test('When the counter is disabled and above minimum, the decrement button is still disabled', async ({ page }) => {
    await page.goto('/?component=Counter&variant=disabledmid');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // count starts at 5, min=0 → atMin is false; only disabled prop keeps button disabled
    await expect(page.locator('[data-testid="counter-value"]')).toHaveText('5');
    await expect(page.locator('[data-testid="counter-decrement"]')).toBeDisabled();
  });

  // Companion: increment button also disabled when disabled=true and below max
  test('When the counter is disabled and below maximum, the increment button is still disabled', async ({ page }) => {
    await page.goto('/?component=Counter&variant=disabledmid');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // count starts at 5, max=10 → atMax is false; only disabled prop keeps button disabled
    await expect(page.locator('[data-testid="counter-value"]')).toHaveText('5');
    await expect(page.locator('[data-testid="counter-increment"]')).toBeDisabled();
  });

  // Companion: reset button also disabled when disabled=true
  test('When the counter is disabled and above minimum, the reset button is still disabled', async ({ page }) => {
    await page.goto('/?component=Counter&variant=disabledmid');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="counter-reset"]')).toBeDisabled();
  });

  // Verify no value change occurs when force-clicking a disabled counter mid-range
  test('When the counter is disabled and above minimum, force-clicking decrement does not change the value', async ({ page }) => {
    await page.goto('/?component=Counter&variant=disabledmid');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="counter-value"]')).toHaveText('5');
    await page.locator('[data-testid="counter-decrement"]').click({ force: true });
    await expect(page.locator('[data-testid="counter-value"]')).toHaveText('5');
  });
});
