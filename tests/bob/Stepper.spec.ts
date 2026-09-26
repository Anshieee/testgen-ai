import { test, expect } from '@playwright/test';
import { callArgs } from '../e2e/_helpers';

// Gap tests for Stepper — Session 10 triage
// Covers survived mutants #2, #5, #6, #8, #9, #18

test.describe('Stepper (gap tests)', () => {

  // GAP — Mutant #5: callback argument wrong (line 29)
  // onStepChange?.(stepId) → onStepChange?.(undefined)
  // Story: "Calls onStepChange callback when step changes"
  // Existing test only checks the callback was called, not what argument it received.
  test('onStepChange receives the correct stepId when clicking a completed step', async ({ page }) => {
    // 'middle' fixture: currentStep='s2', so step s1 is completed (clickable)
    await page.goto('/?component=Stepper&variant=middle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="stepper-button-s1"]').click();
    const calls = await callArgs(page, 'onStepChange');
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0][0]).toBe('s1');
  });

  // GAP — Mutant #8: callback not called (line 37)
  // onStepChange?.(nextStep.id) → silenced
  // Story: "Calls onStepChange callback when step changes"
  // Existing callback test clicks a step button (handleStepClick path), never the Next button (handleNext path).
  test('onStepChange is called when the Next button is clicked', async ({ page }) => {
    await page.goto('/?component=Stepper&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    await page.locator('[data-testid="stepper-next-btn"]').click();
    const calls = await callArgs(page, 'onStepChange');
    expect(calls.length).toBeGreaterThan(0);
  });

  // GAP — Mutant #9: callback argument wrong (line 37)
  // onStepChange?.(nextStep.id) → onStepChange?.(undefined)
  // Same coverage hole as mutant #8 — Next-button path's argument never verified.
  test('onStepChange receives the correct stepId when the Next button is clicked', async ({ page }) => {
    await page.goto('/?component=Stepper&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // default: currentStep='s1'; clicking Next should advance to 's2'
    await page.locator('[data-testid="stepper-next-btn"]').click();
    const calls = await callArgs(page, 'onStepChange');
    expect(calls.length).toBeGreaterThan(0);
    expect(calls[0][0]).toBe('s2');
  });

  // GAP — Mutant #2: comparison off by one (line 27)
  // index <= currentIndex → index < currentIndex
  // The current step (index === currentIndex) is excluded from navigation by the
  // disabled attribute, but the condition in handleStepClick also guards it.
  // With the mutation, clicking the current step would not be guarded in JS —
  // however the button is disabled so it can't be clicked. This is EQUIVALENT.
  // (Logged here as EQUIVALENT; no test needed — see triage table.)

  // GAP — Mutant #6: comparison off by one (line 34)
  // currentIndex < steps.length - 1 → currentIndex <= steps.length - 1
  // When on the last step, Next button is disabled, so handleNext is unreachable.
  // This is EQUIVALENT — no test needed.

  // GAP — Mutant #18: condition inverted (line 78)
  // {index < steps.length - 1 && ...connector...} → {!(index < steps.length - 1) && ...connector...}
  // With the mutation connectors appear only AFTER the last step (never between steps).
  // Story: "Connector lines show progress between steps" and
  //        "Connector lines highlight for completed steps"
  test('Connector lines appear between steps but not after the last step', async ({ page }) => {
    await page.goto('/?component=Stepper&variant=default');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    // With 3 steps there should be exactly 2 connectors (between step 1-2 and 2-3)
    const connectors = page.locator('.stepper-connector');
    await expect(connectors).toHaveCount(2);
    // The last step wrapper must NOT contain a connector
    const lastStep = page.locator('[data-testid="stepper-step-s3"]');
    await expect(lastStep.locator('.stepper-connector')).toHaveCount(0);
  });

  // GAP — Mutant #18 (continued): completed connector carries "completed" class
  // Story: "Connector lines highlight for completed steps"
  test('Connector line for a completed step carries the "completed" class', async ({ page }) => {
    // 'middle' fixture: currentStep='s2', so step s1 is completed → its connector should be completed
    await page.goto('/?component=Stepper&variant=middle');
    await expect(page.locator('[data-testid="harness-root"]')).toBeAttached();
    const firstStepConnector = page.locator('[data-testid="stepper-step-s1"] .stepper-connector');
    await expect(firstStepConnector).toHaveClass(/\bcompleted\b/);
    // The connector after the current step (s2) should NOT be completed
    const secondStepConnector = page.locator('[data-testid="stepper-step-s2"] .stepper-connector');
    await expect(secondStepConnector).not.toHaveClass(/\bcompleted\b/);
  });
});
