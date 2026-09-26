import { test, expect } from '@playwright/test';

// Gap tests for DataTable — Session 10 triage
// Covers survived mutants #9, #14, #15

test.describe('DataTable (gap tests)', () => {

  // GAP — Mutant #9: comparison off by one (line 88)
  // checked={sortedData.length > 0} → checked={sortedData.length >= 0}
  // With the mutation the select-all checkbox would be checked on an empty table
  // (0 === 0 && 0 >= 0 → true). Real behaviour: unchecked when table is empty.
  test('Select-all checkbox is unchecked when the table is empty', async ({ page }) => {
    await page.goto('/?component=DataTable&variant=empty');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await expect(page.locator('[data-testid="select-all-checkbox"]')).not.toBeChecked();
  });

  // GAP — Mutant #14: rendered value dropped (line 115)
  // <td>{row.name}</td> → <td>{null}</td>
  // With the mutation every name cell is blank. Story: "Renders table with data rows from props".
  test('Name column renders the name of each row', async ({ page }) => {
    await page.goto('/?component=DataTable&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    const rows = page.locator('[data-testid^="row-"]');
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    // Each row's second cell (index 1, after checkbox) must contain non-empty text
    for (let i = 0; i < count; i++) {
      const nameCell = rows.nth(i).locator('td').nth(1);
      const text = (await nameCell.textContent()) ?? '';
      expect(text.trim().length).toBeGreaterThan(0);
    }
  });

  // GAP — Mutant #15: rendered value dropped (line 116)
  // <td>{row.email}</td> → <td>{null}</td>
  // With the mutation every email cell is blank. Story: "Renders table with data rows from props".
  test('Email column renders the email of each row', async ({ page }) => {
    await page.goto('/?component=DataTable&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    const rows = page.locator('[data-testid^="row-"]');
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    // Each row's third cell (index 2) must contain non-empty text with '@'
    for (let i = 0; i < count; i++) {
      const emailCell = rows.nth(i).locator('td').nth(2);
      const text = (await emailCell.textContent()) ?? '';
      expect(text.trim()).toContain('@');
    }
  });
});
