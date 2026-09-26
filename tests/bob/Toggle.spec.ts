import { test, expect } from '@playwright/test';
import { callArgs } from './_helpers.js';

// Bob-authored gap tests for Toggle component.
//
// Classification of survived mutants from testgen_verify:
//
//   #1  EQUIVALENT — guard removed (handleClick: if(disabled)return → if(false)return):
//       The button carries disabled={disabled} (line 34), so React's synthetic
//       event system never dispatches onClick to a disabled <button> — the JS guard
//       is dead code and can never be reached while the button is actually disabled.
//
//   #2  GAP — state update skipped (setChecked(next) → no-op):
//       Story "Clicking the toggle switch flips the state from 'Off' to 'On'"
//       The onChange tests click the button and check callback args, but they
//       do not also assert that the visible state text changes.
//
//   #4  KILLED — callback argument wrong (onChange called with undefined)
//   #3  KILLED — callback not called
//
//   #5  GAP — rendered value dropped ({label} → {null}):
//       Story "Toggle renders with the provided label text visible"
//
//   #6  GAP — disabled never set on button (disabled={false}):
//       Story "The toggle switch is disabled and cannot be clicked when the disabled prop is true"

test.describe('Toggle – gap tests', () => {
  // ── State update after click (#2) ────────────────────────────────────────────

  // Story: "Clicking the toggle switch flips the state from 'Off' to 'On'"
  // Kills #2: setChecked(next) skipped → toggle-state display stays 'Off' after click.
  test('Clicking the toggle flips the state text from Off to On', async ({ page }) => {
    await page.goto('/?component=Toggle&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="toggle-state"]')).toHaveText('Off');
    await page.locator('[data-testid="toggle-switch"]').click();
    await expect(page.locator('[data-testid="toggle-state"]')).toHaveText('On');
  });

  // Story: "Clicking the toggle switch again flips the state back from 'On' to 'Off'"
  test('Clicking the toggle twice returns the state text to Off', async ({ page }) => {
    await page.goto('/?component=Toggle&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="toggle-switch"]').click();
    await expect(page.locator('[data-testid="toggle-state"]')).toHaveText('On');
    await page.locator('[data-testid="toggle-switch"]').click();
    await expect(page.locator('[data-testid="toggle-state"]')).toHaveText('Off');
  });

  // ── Label text (#5) ───────────────────────────────────────────────────────────

  // Story: "Toggle renders with the provided label text visible"
  // Kills #5: {label} → {null} → label span is empty.
  test('Toggle renders with the provided label text visible', async ({ page }) => {
    await page.goto('/?component=Toggle&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // default fixture: label='Dark mode'
    await expect(page.locator('[data-testid="toggle-label"]')).toHaveText('Dark mode');
  });

  // ── Disabled button (#6) ──────────────────────────────────────────────────────

  // Story: "The toggle switch is disabled and cannot be clicked when the disabled prop is true"
  // Kills #6: disabled={false} on button → button is enabled when it should not be.
  test('Toggle switch button is natively disabled when disabled prop is true', async ({ page }) => {
    await page.goto('/?component=Toggle&variant=disabled');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="toggle-switch"]')).toBeDisabled();
  });

  // ── onChange argument (#4, kept) ─────────────────────────────────────────────

  // Story: "Clicking the toggle calls the onChange callback with the new boolean value"
  // Existing tests; kept here in the same suite.
  test('onChange is called with `true` when toggling from off to on', async ({ page }) => {
    await page.goto('/?component=Toggle&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="toggle-switch"]').click();
    const args = await callArgs(page, 'onChange');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe(true);
  });

  test('onChange is called with `false` when toggling from on to off', async ({ page }) => {
    await page.goto('/?component=Toggle&variant=checked');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="toggle-state"]')).toHaveText('On');
    await page.locator('[data-testid="toggle-switch"]').click();
    const args = await callArgs(page, 'onChange');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe(false);
  });
});
