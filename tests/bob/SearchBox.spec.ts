import { test, expect } from '@playwright/test';
import { callArgs, callNames } from './_helpers.js';

// Bob-authored gap tests for SearchBox component.
// These tests cover every acceptance criterion with a targeted assertion that
// can distinguish real code from the surviving mutants produced by testgen_verify.

test.describe('SearchBox — gap coverage', () => {
  // ── Typing behaviour (mutants #1 #2 #3 #13) ─────────────────────────────────

  // Story: "Typing into the search input updates the displayed value"
  // Kills #1 (setValue skipped) and #13 (onChange handler removed — input never updates)
  test('Typing updates the displayed value in the input', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="search-input"]').fill('hello');
    await expect(page.locator('[data-testid="search-input"]')).toHaveValue('hello');
  });

  // Story: "Typing calls the onChange callback with the new text"
  // Kills #2 (onChange not called) and #3 (onChange called with undefined)
  test('Typing calls onChange with the new text', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="search-input"]').fill('world');
    const args = await callArgs(page, 'onChange');
    expect(args.length).toBeGreaterThan(0);
    // Last call must carry the typed value, not undefined
    expect(args[args.length - 1][0]).toBe('world');
  });

  // ── Clear-button visibility (mutants #16) ────────────────────────────────────

  // Story: "The clear button is not visible when the input is empty"
  // Kills #16 (value.length >= 0 → clear always shown, even on empty input)
  test('Clear button is not visible when the input is empty', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="search-clear"]')).not.toBeVisible();
  });

  // Story: "The clear button appears once the user has typed at least one character"
  test('Clear button appears after typing', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="search-input"]').fill('x');
    await expect(page.locator('[data-testid="search-clear"]')).toBeVisible();
  });

  // ── Clear button action (mutants #8 #9 #10 #11 #17) ─────────────────────────

  // Story: "Clicking the clear button empties the input"
  // Kills #8 (setValue('') skipped → input stays filled) and #17 (onClick removed → no action)
  test('Clicking the clear button empties the input', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="search-input"]').fill('hello');
    await page.locator('[data-testid="search-clear"]').click();
    await expect(page.locator('[data-testid="search-input"]')).toHaveValue('');
  });

  // Story: "Clicking the clear button calls the onClear callback"
  // Kills #11 (onClear not called)
  test('Clicking the clear button calls onClear', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="search-input"]').fill('hello');
    await page.locator('[data-testid="search-clear"]').click();
    expect(await callNames(page)).toContain('onClear');
  });

  // Story: "Clicking the clear button calls onChange with an empty string"
  // Kills #9 (onChange('') not called) and #10 (onChange called with undefined)
  test('Clicking the clear button calls onChange with an empty string', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="search-input"]').fill('hello');
    await page.locator('[data-testid="search-clear"]').click();
    const args = await callArgs(page, 'onChange');
    const clearCall = args.find(a => a[0] === '');
    expect(clearCall).toBeDefined();
    expect(clearCall![0]).toBe('');
  });

  // ── Enter key search (mutants #4 #5 #14) ────────────────────────────────────

  // Story: "Pressing Enter calls the onSearch callback with the current input value"
  // Kills #4 (onSearch not called), #5 (wrong arg), #14 (onKeyDown removed)
  test('Pressing Enter calls onSearch with the current value', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    const input = page.locator('[data-testid="search-input"]');
    await input.fill('cats');
    await input.press('Enter');
    const args = await callArgs(page, 'onSearch');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe('cats');
  });

  // ── Search button (mutants #6 #7 #19) ───────────────────────────────────────

  // Story: "Clicking the Search button calls the onSearch callback with the current input value"
  // Kills #6 (onSearch not called), #7 (wrong arg), #19 (onClick removed)
  test('Clicking the Search button calls onSearch with the current value', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="search-input"]').fill('dogs');
    await page.locator('[data-testid="search-submit"]').click();
    const args = await callArgs(page, 'onSearch');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe('dogs');
  });

  // ── Disabled state (mutants #12 #20) ─────────────────────────────────────────

  // Story: "When the disabled prop is true, the input is disabled"
  // Kills #12 (disabled={false} on input)
  test('When disabled, the search input is disabled', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=disabled');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="search-input"]')).toBeDisabled();
  });

  // Story: "When the disabled prop is true, the Search button is disabled"
  // Kills #20 (disabled={false} on search button)
  test('When disabled, the Search button is disabled', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=disabled');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="search-submit"]')).toBeDisabled();
  });

  // Story: "When the disabled prop is true, the clear button is disabled when it is visible"
  // Kills the original gap mutant (#18 from verify-SearchBox.json / #18 in verify run)
  test('When the disabled prop is true, the clear button is disabled when it is visible', async ({ page }) => {
    await page.goto('/?component=SearchBox&variant=disabledWithValue');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="search-input"]')).toHaveValue('hello');
    await expect(page.locator('[data-testid="search-clear"]')).toBeVisible();
    await expect(page.locator('[data-testid="search-clear"]')).toBeDisabled();
  });
});
