import { test, expect } from '@playwright/test';
import { propList } from './_helpers.js';

// Bob-authored gap tests for Dropdown.
// Covers survived mutants #10, #11 (dropdown-icon open class) and #18 (option label rendered).

test.describe('Dropdown – gap coverage', () => {

  // GAP for mutants #10 and #11:
  // Story criterion: "Arrow icon rotates when menu is open"
  // The spec has this as test.fixme. The dropdown-icon span gains the class
  // "open" only when isOpen is true (line 63 of Dropdown.tsx).
  // Mutant #10 drops the class entirely; mutant #11 inverts the condition.
  // Both survive because no test asserts the class value.
  test('Arrow icon has "open" class when menu is open and not when closed', async ({ page }) => {
    await page.goto('/?component=Dropdown&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    // Before opening: icon must NOT carry the "open" class.
    const icon = page.locator('[data-testid="dropdown-button"] .dropdown-icon');
    await expect(icon).not.toHaveClass(/\bopen\b/);

    // After opening: icon MUST carry the "open" class.
    await page.locator('[data-testid="dropdown-button"]').click();
    await expect(page.locator('[data-testid="dropdown-menu"]')).toBeVisible();
    await expect(icon).toHaveClass(/\bopen\b/);

    // After closing (click outside): icon must lose the "open" class again.
    const viewport = page.viewportSize()!;
    await page.mouse.click(viewport.width - 5, viewport.height - 5);
    await expect(page.locator('[data-testid="dropdown-menu"]')).toHaveCount(0);
    await expect(icon).not.toHaveClass(/\bopen\b/);
  });

  // GAP for mutant #18:
  // Story criterion: "Menu displays all available options from props"
  // The generated spec only checks the *count* of rendered options, not their
  // label text. Mutant #18 replaces {option.label} with {null}, making every
  // option render empty — but the count check still passes.
  // This test verifies that each visible option element contains the correct
  // label text from the fixture props.
  test('Each option in the menu shows the correct label text', async ({ page }) => {
    await page.goto('/?component=Dropdown&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();

    await page.locator('[data-testid="dropdown-button"]').click();
    await expect(page.locator('[data-testid="dropdown-menu"]')).toBeVisible();

    // Collect expected labels from harness fixture props.
    const expectedLabels = await propList<string>(page, 'options', 'label');
    expect(expectedLabels.length).toBeGreaterThan(0);

    // Every option element must have non-empty text matching its fixture label.
    for (const label of expectedLabels) {
      await expect(
        page.locator('[data-testid^="dropdown-option-"]').filter({ hasText: label })
      ).toHaveCount(1);
    }

    // Belt-and-suspenders: full ordered text match.
    await expect(page.locator('[data-testid^="dropdown-option-"]')).toHaveText(expectedLabels);
  });

});
