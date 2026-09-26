import { test, expect } from '@playwright/test';
import { callArgs } from './_helpers.js';

// Bob-authored gap tests for Accordion component.
// Targets 3 survived mutants not killed by tests/e2e/Accordion.spec.ts:
//
//   Mutant #3  (line 35) – callback argument wrong
//     before: onItemToggle?.(id)
//     after:  onItemToggle?.(undefined as any)
//     gap: the e2e suite only asserts callNames (name present), never the argument value.
//
//   Mutant #6  (line 51) – class dropped
//     before: `accordion-icon ${expandedItems.has(item.id) ? 'expanded' : ''}`
//     after:  `accordion-icon `  (expanded class never added)
//     gap: both icon tests in e2e are test.fixme() — no assertion on the CSS class exists.
//
//   Mutant #7  (line 51) – ternary branches swapped
//     before: expandedItems.has(item.id) ? 'expanded' : ''
//     after:  expandedItems.has(item.id) ? '' : 'expanded'
//     gap: same as #6 — the expanded class is asserted in neither collapsed nor expanded state.

test.describe('Accordion – gap coverage', () => {
  // ----- Mutant #3: callback receives the correct item id -----

  // Story criterion: "Calls onItemToggle callback when item is toggled"
  // The e2e spec only checks that the callback name appears in window.__calls.
  // This test also asserts the argument equals the toggled item's id, killing mutant #3.
  test('onItemToggle is called with the toggled item id', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    // Get the id embedded in the first button's data-testid ("accordion-button-<id>")
    const btnTestId = await page
      .locator('[data-testid^="accordion-button-"]')
      .first()
      .getAttribute('data-testid');
    const expectedId = btnTestId!.replace('accordion-button-', '');

    await page.locator('[data-testid^="accordion-button-"]').first().click();

    const args = await callArgs(page, 'onItemToggle');
    expect(args.length).toBeGreaterThan(0);
    // The first argument must be the item id, not undefined
    expect(args[0][0]).toBe(expectedId);
  });

  // Verify the argument on a second item click too, for extra confidence
  test('onItemToggle is called with the correct id for a different item', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    const btn = page.locator('[data-testid^="accordion-button-"]').nth(1);
    const btnTestId = await btn.getAttribute('data-testid');
    const expectedId = btnTestId!.replace('accordion-button-', '');

    await btn.click();

    const args = await callArgs(page, 'onItemToggle');
    expect(args.length).toBeGreaterThan(0);
    expect(args[0][0]).toBe(expectedId);
  });

  // ----- Mutant #6 & #7: accordion-icon CSS class reflects expansion state -----

  // Story criterion: "Displays expand/collapse icon that rotates" /
  //                  "Visual icon indicates expansion state"
  //
  // The icon span has class "accordion-icon expanded" when expanded, "accordion-icon" when not.
  // Mutant #6 removes the class entirely (never 'expanded').
  // Mutant #7 inverts the logic (class present when collapsed, absent when expanded).
  // Both are killed by asserting the class is ABSENT before clicking and PRESENT after.

  test('Accordion icon gains the expanded class when the item is expanded', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    // Locate the icon inside the first accordion button
    const firstButton = page.locator('[data-testid^="accordion-button-"]').first();
    const icon = firstButton.locator('.accordion-icon');

    // Before expansion: should NOT have the 'expanded' class
    await expect(icon).not.toHaveClass(/\bexpanded\b/);

    // Click to expand
    await firstButton.click();

    // After expansion: MUST have the 'expanded' class (kills mutant #6 — class never added)
    await expect(icon).toHaveClass(/\bexpanded\b/);
  });

  test('Accordion icon loses the expanded class when the item is collapsed again', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    const firstButton = page.locator('[data-testid^="accordion-button-"]').first();
    const icon = firstButton.locator('.accordion-icon');

    // Expand then collapse
    await firstButton.click();
    await expect(icon).toHaveClass(/\bexpanded\b/);

    await firstButton.click();
    // After collapse: 'expanded' class must be gone (kills mutant #7 — class added when collapsed)
    await expect(icon).not.toHaveClass(/\bexpanded\b/);
  });

  test('Collapsed accordion items do not carry the expanded class on their icon', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    // Expand item 0, then check that item 1's icon (still collapsed) has no 'expanded' class.
    // Kills mutant #7 where collapsed items would have the class instead.
    const buttons = page.locator('[data-testid^="accordion-button-"]');
    await buttons.nth(0).click();

    const secondIcon = buttons.nth(1).locator('.accordion-icon');
    await expect(secondIcon).not.toHaveClass(/\bexpanded\b/);
  });

  test('Only the expanded item icon has the expanded class (single mode)', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    const buttons = page.locator('[data-testid^="accordion-button-"]');

    // Expand first item
    await buttons.nth(0).click();
    const firstIcon = buttons.nth(0).locator('.accordion-icon');
    const secondIcon = buttons.nth(1).locator('.accordion-icon');

    await expect(firstIcon).toHaveClass(/\bexpanded\b/);
    await expect(secondIcon).not.toHaveClass(/\bexpanded\b/);

    // Now expand second item — in single mode the first collapses
    await buttons.nth(1).click();
    await expect(firstIcon).not.toHaveClass(/\bexpanded\b/);
    await expect(secondIcon).toHaveClass(/\bexpanded\b/);
  });
  // ── Additional gaps found by testgen_verify ───────────────────────────────────

  // GAP #5: rendered value dropped — {item.title} → {null}
  // Story: "Button text displays item title clearly"
  test('Each accordion button displays the item title text', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // accordionItems in fixtures: a1=First section, a2=Second section, a3=Third section
    await expect(page.locator('[data-testid="accordion-button-a1"] .accordion-title')).toHaveText('First section');
    await expect(page.locator('[data-testid="accordion-button-a2"] .accordion-title')).toHaveText('Second section');
    await expect(page.locator('[data-testid="accordion-button-a3"] .accordion-title')).toHaveText('Third section');
  });

  // GAP #8: condition inverted — !(expandedItems.has(item.id)) → panel shown when NOT expanded
  // Story: "Shows content when item is expanded" / "Hides content when item is collapsed"
  test('Content panel is shown only when the item is expanded', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // Before expansion: panel a1 must not exist in DOM
    await expect(page.locator('[data-testid="accordion-panel-a1"]')).not.toBeAttached();
    await page.locator('[data-testid="accordion-button-a1"]').click();
    // After expansion: panel a1 must be visible
    await expect(page.locator('[data-testid="accordion-panel-a1"]')).toBeVisible();
    // Other panels must remain hidden
    await expect(page.locator('[data-testid="accordion-panel-a2"]')).not.toBeAttached();
  });

  // GAP #9: rendered value dropped — {item.content} → {null} in accordion-content div
  // Story: "Shows content when item is expanded"
  test('Expanded accordion panel displays the item content text', async ({ page }) => {
    await page.goto('/?component=Accordion&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="accordion-button-a1"]').click();
    await expect(page.locator('[data-testid="accordion-panel-a1"] .accordion-content')).toHaveText('First section body');
  });
});
