import { test, expect } from '@playwright/test';
import { callArgs } from './_helpers.js';

// Bob-authored gap tests for Tabs component
// Targeting survived mutants from verify run:
//   #1  (line 26) – state update skipped: setActiveTab not called → active tab never changes
//   #3  (line 27) – callback argument wrong: onTabChange fired with undefined instead of tabId
//   #4  (line 42) – disabled never set: disabled={false} → disabled tab is clickable
//   #6  (line 44) – class dropped: 'active' class never applied
//   #7  (line 44) – ternary swapped: 'active' on inactive tabs, not active tab
//   #8  (line 44) – class dropped: 'disabled' class never applied
//   #9  (line 45) – ternary swapped: 'disabled' on enabled tabs, not disabled tabs
//   #10 (line 48) – rendered value dropped: tab.label replaced with null

test.describe('Tabs – gap tests', () => {
  // GAP #1: state update skipped — setActiveTab not called
  // Story: "Clicking tab button activates that tab" / "Tab content updates when tab changes"
  // Clicking t2 must make that tab active (panel-t2 visible, panel-t1 hidden).
  test('Clicking a tab makes its content panel visible', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Initially t1 panel is visible
    await expect(page.locator('[data-testid="panel-t1"]')).not.toHaveAttribute('hidden');
    await expect(page.locator('[data-testid="panel-t2"]')).toHaveAttribute('hidden', '');
    // Click t2
    await page.locator('[data-testid="tab-t2"]').click();
    // Now t2 panel must be visible and t1 hidden
    await expect(page.locator('[data-testid="panel-t2"]')).not.toHaveAttribute('hidden');
    await expect(page.locator('[data-testid="panel-t1"]')).toHaveAttribute('hidden', '');
  });

  // GAP #1 (aria-selected companion): active tab must have aria-selected="true"
  // Story: "Active tab button has aria-selected='true'"
  test('Active tab button has aria-selected true after clicking', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="tab-t2"]').click();
    await expect(page.locator('[data-testid="tab-t2"]')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-testid="tab-t1"]')).toHaveAttribute('aria-selected', 'false');
  });

  // GAP #3: callback argument wrong
  // Story: "onTabChange callback fires when tab is clicked"
  // Existing e2e only checks callNames; this checks the argument value.
  test('onTabChange is called with the id of the clicked tab', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="tab-t2"]').click();
    const args = await callArgs(page, 'onTabChange');
    expect(args.length).toBeGreaterThan(0);
    expect(args[args.length - 1][0]).toBe('t2');
  });

  // GAP #4: disabled never set — disabled={false} makes disabled tab clickable
  // Story: "Disabled tabs cannot be clicked"
  // The default fixture has t3 with disabled:true; assert the button is natively disabled.
  test('Disabled tab button is natively disabled', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="tab-t3"]')).toBeDisabled();
  });

  // GAP #6 & #7: active class dropped / ternary swapped
  // Story: "Active tab button shows active styling"
  // Assert active tab has 'active' class and inactive tabs do not.
  test('Active tab button has the active CSS class', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // t1 is default active
    await expect(page.locator('[data-testid="tab-t1"]')).toHaveClass(/\bactive\b/);
    await expect(page.locator('[data-testid="tab-t2"]')).not.toHaveClass(/\bactive\b/);
  });

  test('Active class moves to the clicked tab', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="tab-t2"]').click();
    await expect(page.locator('[data-testid="tab-t2"]')).toHaveClass(/\bactive\b/);
    await expect(page.locator('[data-testid="tab-t1"]')).not.toHaveClass(/\bactive\b/);
  });

  // GAP #8 & #9: disabled class dropped / ternary swapped
  // Story: "Disabled tabs show disabled styling"
  // Assert disabled tab has 'disabled' class and enabled tabs do not.
  test('Disabled tab button has the disabled CSS class', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="tab-t3"]')).toHaveClass(/\bdisabled\b/);
    await expect(page.locator('[data-testid="tab-t1"]')).not.toHaveClass(/\bdisabled\b/);
  });

  // GAP #10: rendered value dropped — {tab.label} → {null}
  // Story: "Displays all tabs from tabs prop" — labels must be visible.
  test('Each tab button displays its label text', async ({ page }) => {
    await page.goto('/?component=Tabs&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="tab-t1"]')).toHaveText('Overview');
    await expect(page.locator('[data-testid="tab-t2"]')).toHaveText('Details');
    await expect(page.locator('[data-testid="tab-t3"]')).toHaveText('Disabled');
  });
});
