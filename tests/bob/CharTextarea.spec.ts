import { test, expect } from '@playwright/test';
import { callArgs } from './_helpers.js';

// Bob-authored gap tests for CharTextarea component.
//
// Classification of each survived mutant from testgen_verify:
//
//   #1  EQUIVALENT — comparison off by one (atLimit = value.length > maxLength vs >=):
//       WAIT — this IS a gap. With maxLength=5 and 5 chars typed, >= makes atLimit=true
//       but > makes it false, so the counter class and limit enforcement differ.
//       See GAP test: "Counter gets at-limit class when character count equals maxLength"
//
//   #2  EQUIVALENT — guard removed (handleChange: if(disabled)return):
//       The textarea carries disabled={disabled} (line 52), so the browser never fires
//       onChange on a natively-disabled <textarea>. The JS guard is unreachable dead code.
//
//   #3  GAP — state update skipped (setValue not called):
//       Story "Typing updates the displayed value"
//
//   #4  GAP — callback not called (onChange not fired on typing):
//       Story "Typing fires the onChange callback"
//
//   #5  GAP — callback argument wrong (onChange fires with undefined):
//       Same story criterion as #4
//
//   #6  EQUIVALENT — guard removed (handleClear: if(disabled)return):
//       The clear button carries disabled={disabled||value.length===0}, so onClick
//       is never dispatched by the browser when disabled=true. Dead code.
//
//   #7  GAP — state update skipped (setValue('') skipped on clear):
//       Story "Clicking Clear removes all text"
//
//   #8  GAP — callback not called (onChange('') not fired on clear):
//       Story "Clicking Clear fires onChange with empty string"
//
//   #9  GAP — callback argument wrong (onChange fires with undefined on clear):
//       Same story criterion as #8
//
//   #10 OUT-OF-STORY — class dropped (char-textarea-disabled on wrapper div):
//       No story criterion mentions the wrapper's CSS class.
//
//   #11 OUT-OF-STORY — ternary swapped (same wrapper class):
//       Same as #10.
//
//   #12 GAP — disabled never set on textarea (disabled={false}):
//       Story "When the disabled prop is true, the textarea cannot be edited"
//
//   #13 GAP — handler removed (onChange={undefined} on textarea):
//       Story "Typing updates the displayed value" — without handler, typing does nothing
//
//   #14 OUT-OF-STORY — class dropped (char-textarea-at-limit on textarea field):
//       Story says "the counter receives a visual indicator class"; the textarea field's
//       own class is not mentioned.
//
//   #15 OUT-OF-STORY — ternary swapped (same field class):
//       Same as #14.
//
//   #16 GAP — handler removed (onClick={undefined} on clear button):
//       Story "Clicking Clear button removes all text"
//
//   #17 KILLED — disabled condition dropped (drops `disabled` flag but keeps value.length===0)
//   #18 KILLED — disabled never set on clear (disabled={false})
//
//   #19 GAP — disabled condition dropped (drops value.length===0 check):
//       Story "The Clear button is disabled when the textarea is empty"
//
//   #20 GAP — rendered value dropped ({remaining} → {null}):
//       Story "The character counter displays remaining/max"

test.describe('CharTextarea – gap tests', () => {
  // ── Typing behaviour (#1 #3 #4 #5 #13) ──────────────────────────────────────

  // Story: "Typing updates the displayed value and decreases the remaining character count"
  // Kills #3 (setValue skipped → display never changes) and #13 (onChange handler removed)
  test('Typing updates the displayed value', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="char-textarea-input"]').fill('hi');
    await expect(page.locator('[data-testid="char-textarea-input"]')).toHaveValue('hi');
  });

  // Story: "Typing fires the onChange callback with the current value on every keystroke"
  // Kills #4 (onChange not called) and #5 (onChange called with undefined)
  test('Typing calls onChange with the typed value', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="char-textarea-input"]').fill('abc');
    const args = await callArgs(page, 'onChange');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe('abc');
  });

  // ── Counter display (#20) ────────────────────────────────────────────────────

  // Story: "The character counter displays the remaining characters out of the maximum (remaining/max)"
  // Kills #20 ({remaining} → {null} shows "/5" instead of "5/5" or "3/5")
  test('Counter shows remaining/max correctly', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Fresh fixture: maxLength=5, value='', remaining=5 → "5/5"
    await expect(page.locator('[data-testid="char-textarea-counter"]')).toHaveText('5/5');
    // Type 2 chars → remaining=3 → "3/5"
    await page.locator('[data-testid="char-textarea-input"]').fill('ab');
    await expect(page.locator('[data-testid="char-textarea-counter"]')).toHaveText('3/5');
  });

  // ── At-limit counter class (#1) ───────────────────────────────────────────────

  // Story: "When text length reaches the maximum, the counter receives a visual indicator class"
  // Kills #1 (atLimit = value.length > maxLength instead of >=):
  // With > instead of >=, typing exactly maxLength chars leaves atLimit=false →
  // counter never gets char-textarea-counter-limit class at the boundary.
  test('Counter gets at-limit class when character count equals maxLength', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Type exactly maxLength=5 characters
    await page.locator('[data-testid="char-textarea-input"]').fill('abcde');
    // Counter must carry char-textarea-counter-limit class at exactly the limit
    await expect(page.locator('[data-testid="char-textarea-counter"]')).toHaveClass(/char-textarea-counter-limit/);
  });

  test('Counter does not have at-limit class one character below the limit', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="char-textarea-input"]').fill('abcd');
    await expect(page.locator('[data-testid="char-textarea-counter"]')).not.toHaveClass(/char-textarea-counter-limit/);
  });

  // ── Clear button (#7 #8 #9 #16 #19) ─────────────────────────────────────────

  // Story: "Clicking the Clear button removes all text and resets the character counter"
  // Kills #7 (setValue('') skipped → text stays) and #16 (onClick removed → no action)
  test('Clicking Clear removes all text', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="char-textarea-input"]').fill('abc');
    await page.locator('[data-testid="char-textarea-clear"]').click();
    await expect(page.locator('[data-testid="char-textarea-input"]')).toHaveValue('');
  });

  // Story: "Clicking Clear fires the onChange callback with an empty string"
  // Kills #8 (onChange('') not called) and #9 (onChange called with undefined)
  test('Clicking Clear calls onChange with an empty string', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="char-textarea-input"]').fill('abc');
    await page.locator('[data-testid="char-textarea-clear"]').click();
    const args = await callArgs(page, 'onChange');
    const clearCall = args.find(a => a[0] === '');
    expect(clearCall).toBeDefined();
    expect(clearCall![0]).toBe('');
  });

  // Story: "The Clear button is disabled when the textarea is empty"
  // Kills #19 (drops value.length===0 check → Clear is enabled even on empty textarea)
  test('Clear button is disabled when the textarea is empty', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // On mount, value is empty → Clear must be disabled
    await expect(page.locator('[data-testid="char-textarea-clear"]')).toBeDisabled();
  });

  // Story: "After clearing, the Clear button becomes disabled again"
  test('After clearing, the Clear button is disabled again', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="char-textarea-input"]').fill('abc');
    // Clear button must be enabled when there is text
    await expect(page.locator('[data-testid="char-textarea-clear"]')).toBeEnabled();
    await page.locator('[data-testid="char-textarea-clear"]').click();
    // After clear, must be disabled again
    await expect(page.locator('[data-testid="char-textarea-clear"]')).toBeDisabled();
  });

  // ── Disabled state (#12) ──────────────────────────────────────────────────────

  // Story: "When the disabled prop is true, the textarea cannot be edited"
  // Kills #12 (disabled={false} on textarea → textarea is enabled when it should not be)
  test('When disabled, the textarea is natively disabled', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=disabled');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="char-textarea-input"]')).toBeDisabled();
  });

  // Story: "When the disabled prop is true, the Clear button is disabled even when there is existing text"
  // Kills #17 & #18 (already killed); kept for documentation.
  test('When the disabled prop is true, the Clear button is disabled even when there is existing text', async ({ page }) => {
    await page.goto('/?component=CharTextarea&variant=disabledWithText');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="char-textarea-input"]')).toHaveValue('hi');
    await expect(page.locator('[data-testid="char-textarea-clear"]')).toBeDisabled();
  });
});
