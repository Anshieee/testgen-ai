# Held-out evaluation round 3 of TestGenAI. Stay blind: do NOT open or read anything in src/, tests/ or harness/, and do NOT call any testgen tool until the story is written. (1) Pick ONE common interactive UI component that is not already in examples/ (not Toggle or Rating; for example a quantity Counter with min/max, a dismissible Alert, a Chip/Tag input, a Collapsible card or an Accordion-like FAQ item) and write examples/<Name>.tsx in React + TypeScript with data-testid attributes, in the style of the existing examples. (2) Write examples/<Name>.story.md in the format of examples/Button.story.md with 8 to 12 acceptance criteria written the way a product owner would, not tuned for any tool. Do not add harness fixtures: TestGenAI derives them from the prop types. (3) Only now call testgen_generate and then testgen_run for <Name>. (4) Audit every ASSERTED test: read tests/e2e/<Name>.spec.ts and check it really proves its criterion, including negations. Report a table of criterion, ASSERTED (rule) or PENDING, and test result, plus any misassertion or failure and whose fault it is.

---

**Status:** active  **Date:** 2026-09-26

---

### 👤 User

Held-out evaluation round 3 of TestGenAI. Stay blind: do NOT open or read anything in src/, tests/ or harness/, and do NOT call any testgen tool until the story is written. (1) Pick ONE common interactive UI component that is not already in examples/ (not Toggle or Rating; for example a quantity Counter with min/max, a dismissible Alert, a Chip/Tag input, a Collapsible card or an Accordion-like FAQ item) and write examples/<Name>.tsx in React + TypeScript with data-testid attributes, in the style of the existing examples. (2) Write examples/<Name>.story.md in the format of examples/Button.story.md with 8 to 12 acceptance criteria written the way a product owner would, not tuned for any tool. Do not add harness fixtures: TestGenAI derives them from the prop types. (3) Only now call testgen_generate and then testgen_run for <Name>. (4) Audit every ASSERTED test: read tests/e2e/<Name>.spec.ts and check it really proves its criterion, including negations. Report a table of criterion, ASSERTED (rule) or PENDING, and test result, plus any misassertion or failure and whose fault it is.

---

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[-] Pick a component and write examples/<Name>.tsx
[ ] Write examples/<Name>.story.md (8-12 acceptance criteria)
[ ] Call testgen_generate for <Name>
[ ] Call testgen_run for <Name>
[ ] Audit every ASSERTED test and report findings table


### 🤖 Assistant

> 🔧 called: list_files

First, let me check what's already in examples/ to avoid duplicates.

> 🔧 **list_files** — examples

### 🤖 Assistant

> 🔧 called: read_file, read_file

Let me review an existing example for style reference.

> 🔧 **read_file** — examples/Button.tsx

> 🔧 **read_file** — examples/Button.story.md

### 🤖 Assistant

> 🔧 called: read_file

Now I'll look at one more example to understand the TSX style better (a slightly more complex one):

> 🔧 **read_file** — examples/Toggle.tsx

### 🤖 Assistant

> 🔧 called: write_file

I'll build a **dismissible Alert** component — a common UI pattern not yet in examples. Let me write the component first:

> 🔧 **write_file** — examples/Alert.tsx

### 🤖 Assistant

> 🔧 called: write_file

Now write the story — 8-12 criteria, product-owner style, no harness fixtures:

> 🔧 **write_file** — # Alert Component

## Description
A contextual feedback message that appears inline on the page to inform users about the status of an action or the state of the system. Alerts can be informational, positive, cautionary, or critical. Dismissible alerts let the user remove them once read.

## Acceptance Criteria
- The alert displays the message text passed to it
- When a title is provided, the title appears above the message
- When no title is provided, the title area is not rendered
- The alert reflects the correct severity: info, success, warning, and error variants are all supported
- A dismissible alert shows a dismiss button
- A non-dismissible alert does not show a dismiss button
- Clicking the dismiss button removes the alert from the page
- Clicking the dismiss button calls the onDismiss callback
- After dismissal the alert is no longer visible
- The dismiss button has an accessible label so screen-reader users know its purpose
- The alert container has the ARIA role "alert" so assistive technology announces it automatically


### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Pick a component and write examples/Alert.tsx
[x] Write examples/Alert.story.md (11 acceptance criteria)
[-] Call testgen_generate for Alert
[ ] Call testgen_run for Alert
[ ] Audit every ASSERTED test and report findings table


### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_generate



> 🔧 **mcp__testgen__testgen_generate** — Alert

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Pick a component and write examples/Alert.tsx
[x] Write examples/Alert.story.md (11 acceptance criteria)
[x] Call testgen_generate for Alert
[-] Call testgen_run for Alert
[ ] Audit every ASSERTED test and report findings table


### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_run



> 🔧 **mcp__testgen__testgen_run** — Alert

### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_run



> 🔧 **mcp__testgen__testgen_run** — Alert

### 🤖 Assistant

> 🔧 called: execute_command

Let me try running the tests directly:

> 🔧 **execute_command** — cd /Users/apple/Documents/testgen-ai && npx playwright test tests/e2e/Alert.spec.ts --reporter=list 2>&1

### 🤖 Assistant

> 🔧 called: read_file

Now let me read the generated spec to audit it fully:

> 🔧 **read_file** — tests/e2e/Alert.spec.ts

### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_analyze

Now let me investigate what the harness fixtures actually look like to understand why the tests are failing:

> 🔧 **mcp__testgen__testgen_analyze** — Alert

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Pick a component and write examples/Alert.tsx
[x] Write examples/Alert.story.md (11 acceptance criteria)
[x] Call testgen_generate for Alert
[x] Call testgen_run for Alert
[-] Audit every ASSERTED test and report findings table


### 🤖 Assistant

Now I have everything needed. Let me do a careful audit of each asserted test.

---

## Audit

### Understanding the root causes of failures

The three failing tests all use `variant=default`. The `default` harness fixture has `dismissible` **not set** (i.e. `false`), so `alert-dismiss` is **never rendered** in the default variant. Let's verify this reading against the `testgen_analyze` output above:

- `default`: `{"message":"'Message text'","title":"'Title text'","onDismiss":"spy"}` — no `dismissible`, so `dismissible=false`
- `dismissible`: `{"message":"'Message text'","title":"'Title text'","onDismiss":"spy","dismissible":"true"}`

### Test-by-test audit

**Test: "A dismissible alert shows a dismiss button"** (rule: `present`, line 35)
- Criterion: *A dismissible alert shows a dismiss button*
- The test loads `variant=default`, which has `dismissible` **not set** → dismiss button is never rendered → `toBeVisible()` correctly fails.
- **Misassertion**: TestGenAI used the wrong variant. The `present` rule correctly identifies that `alert-dismiss` is conditionally rendered when `dismissible=true`, but then picked `variant=default` (no dismiss button) instead of `variant=dismissible`. **Fault: TestGenAI** — wrong fixture variant selected.

**Test: "A non-dismissible alert does not show a dismiss button"** (rule: `close-action`, line 42)
- Criterion: *A non-dismissible alert does not show a dismiss button*
- The test tries to **click** `alert-dismiss` on the `default` variant and then asserts the alert is still visible and `onDismiss` was not called. The logic maps to "close action on the wrong fixture" — but worse, it clicks the dismiss button that doesn't exist in `default`, so it times out.
- **Misassertion**: The correct assertion for "non-dismissible does NOT show a dismiss button" is `expect(locator('alert-dismiss')).not.toBeVisible()` (or `toHaveCount(0)`). Instead the test tries to click the non-existent button, which is both the wrong assertion shape and causes a timeout. **Fault: TestGenAI** — generated a click-based "negative dismiss" test that directly contradicts the criterion (absence, not interaction), and timed out waiting for a non-existent element.

**Test: "Clicking the dismiss button calls the onDismiss callback"** (rule: `callback`, line 57)
- Criterion: *Clicking the dismiss button calls the onDismiss callback*
- The test loads `variant=default` (no dismiss button rendered) and tries to click `alert-dismiss:not([disabled])`. The element doesn't exist → timeout.
- **Misassertion**: Again the wrong variant is used. The `dismissible` variant would have the dismiss button. **Fault: TestGenAI** — wrong fixture variant selected.

**Test: "The alert container has the ARIA role 'alert'"** (rule: `aria`, line 77)
- Criterion: *The alert container has the ARIA role "alert" so assistive technology announces it automatically*
- Loads `variant=default`, asserts `[role="alert"]` appears exactly once and `data-testid="alert"` has `role="alert"`.
- The component unconditionally renders `role="alert"` on the root `<div>` in the `default` variant (not dismissed). This is correct.
- **Result: PASS ✓** — assertion fully proves the criterion.

---

## Full Results Table

| # | Criterion | Status | Rule | Test Result | Notes |
|---|-----------|--------|------|-------------|-------|
| 1 | The alert displays the message text passed to it | **PENDING** | — | ⏭ skipped | No observable assertion generated; criterion is fully testable (`alert-message` text content) |
| 2 | When a title is provided, the title appears above the message | **PENDING** | — | ⏭ skipped | Testable via `alert-title` visibility in `default` variant |
| 3 | When no title is provided, the title area is not rendered | **PENDING** | — | ⏭ skipped | Testable via `alert-title` not present in a variant without `title` |
| 4 | The alert reflects the correct severity: info, success, warning, and error variants | **PENDING** | — | ⏭ skipped | Testable via `data-severity` attribute or `alert-<severity>` class |
| 5 | A dismissible alert shows a dismiss button | **ASSERTED** `present` | ❌ FAIL | **TestGenAI fault** — test uses `variant=default` (no dismiss button); should use `variant=dismissible` |
| 6 | A non-dismissible alert does not show a dismiss button | **ASSERTED** `close-action` | ❌ FAIL (timeout) | **TestGenAI fault** — tries to *click* a non-existent button instead of asserting its absence; also wrong variant logic |
| 7 | Clicking the dismiss button removes the alert from the page | **PENDING** | — | ⏭ skipped | Testable: click `alert-dismiss` in `dismissible` variant, assert `alert` `not.toBeVisible()` |
| 8 | Clicking the dismiss button calls the onDismiss callback | **ASSERTED** `callback` | ❌ FAIL (timeout) | **TestGenAI fault** — uses `variant=default` (no dismiss button); should use `variant=dismissible` |
| 9 | After dismissal the alert is no longer visible | **PENDING** | — | ⏭ skipped | Duplicate of #7 intent; testable same way |
| 10 | The dismiss button has an accessible label | **PENDING** | — | ⏭ skipped | Testable via `aria-label` attribute on `alert-dismiss` |
| 11 | The alert container has the ARIA role "alert" | **ASSERTED** `aria` | ✅ PASS | Correct — `role="alert"` asserted on `data-testid="alert"` in `default` variant |

---

## Summary

**1 of 4 asserted tests passed.** All 3 failures are **TestGenAI's fault**, not the component's. The component is correct:

- **Root cause for tests 5, 8**: `present` and `callback` rules correctly identified the dismiss-button elements, but the generator always routed to `variant=default` rather than the `dismissible` fixture it derived from prop types. The dismiss button only renders when `dismissible=true`.

- **Root cause for test 6**: The `close-action` rule generated an interaction-based test (click → still visible → no callback) to prove *absence* of a dismiss button, when the correct shape is a pure visibility assertion (`not.toBeVisible()`). It also timed out because it tried to click a non-existent element.

- **7 PENDING criteria** are honest. Six of them (`#1, #2, #3, #4, #7/#9, #10`) are genuinely observable with the existing `data-testid` attributes and harness fixtures — they are undertested opportunities, not untestable claims.