import { test, expect } from '@playwright/test';
import { callNames, callArgs } from './_helpers.js';

// Bob-authored gap tests for LoginForm component.
//
// Classification of each survived mutant from testgen_verify:
//
//   #1  GAP — setError('') skipped on new attempt:
//       Story "Form clears errors on new attempt"
//
//   #2  GAP — setError('Email and password are required') skipped:
//       Story "Form requires both email and password" / "Form displays error messages"
//
//   #3  KILLED — setError('Invalid email format') skipped
//
//   #4  GAP — onSubmit not called:
//       Story "Form calls onSubmit with correct credentials"
//
//   #5  GAP — onSubmit called with undefined instead of (email, password):
//       Same story criterion as #4
//
//   #9  GAP — email input disabled={false} during loading:
//       Story "Form is disabled during submission"
//
//   #12 GAP — password input disabled={false} during loading:
//       Same story criterion as #9
//
//   #15 GAP — submit button disabled={false} during loading:
//       Same story criterion as #9
//
//   #16 GAP — ternary swapped: shows 'Login' during loading, 'Logging in...' when idle:
//       Story "Submit button shows loading state"

test.describe('LoginForm — gap coverage', () => {
  // ── Invalid email format (#3, kept) ─────────────────────────────────────────

  // Kills #3: setError('Invalid email format') skipped.
  // Uses dispatchEvent to bypass browser type="email" constraint validation so
  // the JS guard on line 25 is actually reached.
  test('Form shows "Invalid email format" error for a value without @ sign', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="password-input"]').fill('Passw0rd123!');
    await page.locator('[data-testid="email-input"]').fill('notanemail');
    await page.locator('[data-testid="login-form"]').evaluate((form) => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await expect(page.locator('[data-testid="error-message"]')).toHaveText('Invalid email format');
    expect(await callNames(page)).not.toContain('onSubmit');
  });

  // ── Required fields error (#2) ───────────────────────────────────────────────

  // Story: "Form requires both email and password" / "Form displays error messages"
  // Kills #2: setError('Email and password are required') skipped → error never shown.
  test('Form shows "Email and password are required" when submitted with empty fields', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Both fields empty; use dispatchEvent to avoid native form validation
    await page.locator('[data-testid="login-form"]').evaluate((form) => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await expect(page.locator('[data-testid="error-message"]')).toHaveText('Email and password are required');
    expect(await callNames(page)).not.toContain('onSubmit');
  });

  // ── Clear errors on new attempt (#1) ─────────────────────────────────────────

  // Story: "Form clears errors on new attempt"
  // Kills #1: setError('') skipped → old error stays visible on next submit attempt.
  test('Form clears the error message when a new submit attempt starts', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    // First: trigger an error (empty fields)
    await page.locator('[data-testid="login-form"]').evaluate((form) => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();

    // Second: fill valid credentials and submit — error must be cleared
    await page.locator('[data-testid="email-input"]').fill('user@example.com');
    await page.locator('[data-testid="password-input"]').fill('secret');
    await page.locator('[data-testid="login-form"]').evaluate((form) => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    // Error message must no longer be rendered
    await expect(page.locator('[data-testid="error-message"]')).not.toBeAttached();
  });

  // ── onSubmit called with correct args (#4 #5) ────────────────────────────────

  // Story: "Form calls onSubmit with correct credentials"
  // Kills #4 (onSubmit not called) and #5 (onSubmit called with undefined).
  test('Form calls onSubmit with the typed email and password', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="email-input"]').fill('user@example.com');
    await page.locator('[data-testid="password-input"]').fill('secret123');
    await page.locator('[data-testid="login-form"]').evaluate((form) => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    const args = await callArgs(page, 'onSubmit');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe('user@example.com');
    expect(args[args.length - 1][1]).toBe('secret123');
  });

  // ── Disabled during loading (#9 #12 #15) ─────────────────────────────────────

  // Story: "Form is disabled during submission"
  // Kills #9 (email input not disabled), #12 (password input not disabled),
  // #15 (submit button not disabled) when isLoading=true.
  test('Email input is disabled when isLoading is true', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=loading');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="email-input"]')).toBeDisabled();
  });

  test('Password input is disabled when isLoading is true', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=loading');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="password-input"]')).toBeDisabled();
  });

  test('Submit button is disabled when isLoading is true', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=loading');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="submit-button"]')).toBeDisabled();
  });

  // ── Loading state text (#16) ──────────────────────────────────────────────────

  // Story: "Submit button shows loading state"
  // Kills #16 (ternary swapped: shows 'Login' when loading, 'Logging in...' when not).
  test('Submit button shows "Logging in..." text when isLoading is true', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=loading');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="submit-button"]')).toHaveText('Logging in...');
  });

  test('Submit button shows "Login" text when isLoading is false', async ({ page }) => {
    await page.goto('/?component=LoginForm&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="submit-button"]')).toHaveText('Login');
  });
});
