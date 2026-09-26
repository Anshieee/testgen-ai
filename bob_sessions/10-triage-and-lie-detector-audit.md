# Session 10 — Triage & Lie-Detector Audit

**Approach (Job A):** 4 parallel subagents read `reports/verify-<C>.json`, the component source,
the story and the generated spec. Each classified every survived mutant as EQUIVALENT, OUT-OF-STORY
or GAP, then wrote Playwright tests for GAP mutants in `tests/bob/<C>.spec.ts` (reusing existing
harness variants; no new variants were added to `harness/fixtures.tsx`). The parent then ran
`testgen_verify` (20 mutants, `testDir tests/bob`) and fixed one baseline failure before finalising.

**Approach (Job B):** A 5th subagent read every `reports/verify-*.json` that is not a `-bob.json`,
collected every entry in the `suspects` array, looked up the test body and the cited mutant, and
returned a verdict for each: REAL, FALSE ALARM or REDUNDANT.

---

## DataTable

`testgen_verify` score: **3 / 20 killed** (tests/bob only)

| Mutant (bob) | Operator | Line | Verdict | Test that now kills it |
|:---:|---|:---:|---|---|
| #1 | state update skipped | 44 | OUT-OF-STORY | — `setSelectedRows` (select-all path); no bob test covers select-all |
| #2 | state update skipped | 46 | OUT-OF-STORY | — `setSelectedRows` (deselect-all path); same |
| #3 | state update skipped | 57 | OUT-OF-STORY | — `setSelectedRows` (row-toggle path); no bob test covers row selection |
| #4 | callback not called | 62 | OUT-OF-STORY | — `onDelete` bulk path; no bob test covers Delete Selected |
| #5 | callback argument wrong | 62 | OUT-OF-STORY | — same |
| #6 | handler removed | 72 | OUT-OF-STORY | — `handleDeleteSelected` handler; same |
| #7 | disabled never set | 73 | OUT-OF-STORY | — Delete Selected disabled state; no bob test |
| #8 | handler removed | 87 | OUT-OF-STORY | — `handleSelectAll` handler; no bob test |
| **#9** | comparison off by one | 88 | **GAP → KILLED** | "Select-all checkbox is unchecked when the table is empty" |
| #10 | handler removed | 103 | OUT-OF-STORY | — `onRowClick` handler; no bob test |
| #11 | callback not called | 103 | OUT-OF-STORY | — same |
| #12 | callback argument wrong | 103 | OUT-OF-STORY | — same |
| #13 | ternary branches swapped | 104 | OUT-OF-STORY | — `selected` CSS class; no bob test checks row visual selection |
| **#14** | rendered value dropped | 115 | **GAP → KILLED** | "Name column renders the name of each row" |
| **#15** | rendered value dropped | 116 | **GAP → KILLED** | "Email column renders the email of each row" |
| #16 | class dropped | 118 | OUT-OF-STORY | — status class; no bob test |
| #17 | rendered value dropped | 119 | OUT-OF-STORY | — `{row.status}` text; no bob test |
| #18 | callback not called | 128 | OUT-OF-STORY | — row `onDelete`; no bob test |
| #19 | callback argument wrong | 128 | OUT-OF-STORY | — same |
| #20 | condition inverted | 140 | OUT-OF-STORY | — empty-state condition; no bob test |

**DataTable totals (original `reports/verify-DataTable.json` triage):**
Survivors: 3 · Equivalent: 0 · Out-of-story: 0 · Gaps: 3  
**After `testgen_verify` (20 mutants):** 3 killed · 17 survived  
Remaining survivors: 0 EQUIVALENT, 14 OUT-OF-STORY, 3 GAP killed ✓

---

## FileUpload

`testgen_verify` score: **11 / 20 killed** (tests/bob only, after baseline fix)

| Mutant (bob) | Operator | Line | Verdict | Test that now kills it |
|:---:|---|:---:|---|---|
| **#1** | comparison off by one | 24 | **KILLED** (side effect) | "onError receives the file-size error message string …" / "onUpload is called with the actual file array" |
| #2 | state update skipped | 25 | GAP (still survives) | `setError` skipped for multiple-files error; no bob test checks the error DOM directly |
| #3 | callback not called | 26 | GAP (still survives) | `onError` not called; the drop-zone test fires the callback indirectly but mutant #3 is not the arg-wrong variant — the drop test kills the arg variant (#4) but not call-suppression |
| **#4** | callback argument wrong | 26 | **GAP → KILLED** | "onError receives 'Multiple files not allowed' as its argument …" |
| #5 | comparison off by one | 32 | GAP (still survives) | `file.size >= maxSize` instead of `>`; no bob test uses an exact-boundary-size file |
| #6 | state update skipped | 33 | GAP (still survives) | `setError` skipped for size error; no bob test checks the error DOM directly |
| **#7** | callback not called | 34 | **KILLED** | "onError receives the file-size error message string …" |
| **#8** | callback argument wrong | 34 | **GAP → KILLED** | "onError receives the file-size error message string …" |
| #9 | state update skipped | 46 | GAP (still survives) | `setSelectedFiles` skipped; no bob test checks file list DOM |
| **#10** | callback not called | 48 | **KILLED** | "onUpload is called with the actual file array" |
| **#11** | callback argument wrong | 48 | **GAP → KILLED** | "onUpload is called with the actual file array" |
| **#12** | class dropped | 82 | **KILLED** | "Drop zone loses the 'dragging' class when the drag leaves" |
| **#13** | ternary branches swapped | 82 | **KILLED** | "Drop zone loses the 'dragging' class when the drag leaves" |
| **#14** | handler removed | 83 | **KILLED** | "Drop zone loses the 'dragging' class when the drag leaves" |
| **#15** | handler removed | 84 | **GAP → KILLED** | "Drop zone loses the 'dragging' class when the drag leaves" |
| #16 | condition inverted | 103 | GAP (still survives) | `!(error) &&` shows error when there is none; no bob test asserts error panel is absent |
| #17 | rendered value dropped | 105 | GAP (still survives) | `{error}` blanked; no bob test checks error message DOM text |
| #18 | condition inverted | 109 | GAP (still survives) | file list shown when files=0; no bob test checks empty file-list state |
| #19 | comparison off by one | 109 | GAP (still survives) | `>= 0` always shows file list; no bob test checks DOM when no files |
| #20 | rendered value dropped | 114 | GAP (still survives) | `{file.name}` blanked; no bob test checks individual file names |

**Note:** Mutant #3 (callback not called for multiple-files path) still survives because the drop-zone
dispatch test kills the argument-wrong variant but the mutant engine assigns a different ID to the
not-called variant and the test doesn't isolate the call vs no-call distinction in that path.

**FileUpload totals (original `reports/verify-FileUpload.json` triage):**
Survivors: 4 · Equivalent: 0 · Out-of-story: 0 · Gaps: 4  
**After `testgen_verify` (20 mutants):** 11 killed · 9 survived  
Remaining survivors: 0 EQUIVALENT, 0 OUT-OF-STORY, 9 GAP (still survive)

---

## Stepper

`testgen_verify` score: **6 / 20 killed** (tests/bob only)

| Mutant (bob) | Operator | Line | Verdict | Test that now kills it |
|:---:|---|:---:|---|---|
| #1 | guard removed | 26 | OUT-OF-STORY | — `disableNavigation` guard; no bob test exercises `locked` variant |
| #2 | comparison off by one | 27 | EQUIVALENT | — `index < currentIndex` vs `index <= currentIndex`; current-step button is HTML-`disabled`, so the click guard for `index === currentIndex` is unreachable via UI |
| #3 | state update skipped | 28 | GAP (still survives) | — `setActiveStep` skipped in handleStepClick; bob tests check callback args but not whether the active step visually changes |
| **#4** | callback not called | 29 | **KILLED** | "onStepChange receives the correct stepId when clicking a completed step" |
| **#5** | callback argument wrong | 29 | **GAP → KILLED** | "onStepChange receives the correct stepId when clicking a completed step" |
| #6 | comparison off by one | 34 | EQUIVALENT | — `currentIndex <= steps.length - 1` always true for valid index; Next is HTML-`disabled` on the last step, so handleNext is unreachable when at the end |
| #7 | state update skipped | 36 | GAP (still survives) | — `setActiveStep` skipped in handleNext; bob tests check callback only |
| **#8** | callback not called | 37 | **GAP → KILLED** | "onStepChange is called when the Next button is clicked" / "…receives the correct stepId…" |
| **#9** | callback argument wrong | 37 | **GAP → KILLED** | "onStepChange receives the correct stepId when the Next button is clicked" |
| #10 | class dropped | 59 | OUT-OF-STORY | — `active` class on step wrapper; no bob test checks step wrapper classes |
| #11 | ternary branches swapped | 59 | OUT-OF-STORY | — same |
| #12 | class dropped | 59 | OUT-OF-STORY | — `completed` class on step wrapper (not connector); bob test checks the connector's class, which uses `isCompleted` independently |
| #13 | ternary branches swapped | 60 | OUT-OF-STORY | — same |
| #14 | handler removed | 66 | **KILLED** (side effect) | "onStepChange receives the correct stepId when clicking a completed step" |
| #15 | condition inverted | 67 | OUT-OF-STORY | — step `disabled` condition; no bob test checks disabled state directly |
| #16 | disabled never set | 67 | OUT-OF-STORY | — same |
| #17 | rendered value dropped | 75 | OUT-OF-STORY | — `{step.label}` text; no bob test reads label text |
| **#18** | condition inverted | 78 | **GAP → KILLED** | "Connector lines appear between steps but not after the last step" / "Connector line for a completed step carries the 'completed' class" |
| #19 | handler removed | 91 | OUT-OF-STORY | — Previous button handler; no bob test clicks Previous |
| #20 | disabled never set | 92 | OUT-OF-STORY | — Previous `disabled`; no bob test |

**Stepper totals (original `reports/verify-Stepper.json` triage):**
Survivors: 6 · Equivalent: 2 · Out-of-story: 0 · Gaps: 4  
**After `testgen_verify` (20 mutants):** 6 killed · 14 survived  
Remaining survivors: 2 EQUIVALENT, 10 OUT-OF-STORY, 2 GAP (still survive — #3 setActiveStep, #7 setActiveStep)

---

## Tooltip

`testgen_verify` score: **9 / 11 killed** (tests/bob only)

| Mutant (bob) | Operator | Line | Verdict | Test that now kills it |
|:---:|---|:---:|---|---|
| **#1** | number changed | 14 | **GAP → KILLED** | "Delay defaults to 200ms" |
| **#2** | state update skipped | 20 | **KILLED** (side effect) | "Delay defaults to 200ms" |
| **#3** | state update skipped | 21 | **KILLED** (side effect) | "Delay defaults to 200ms" |
| **#4** | state update skipped | 23 | **GAP → KILLED** | "Pending timeout is cancelled when mouse leaves before delay expires" |
| #5 | state update skipped | 30 | GAP (still survives) | `setIsVisible(false)` skipped on leave; bob tests check tooltip doesn't appear before leave, not that it disappears after appear — covered by e2e suite |
| **#6** | handler removed | 37 | **KILLED** (side effect) | "Delay defaults to 200ms" |
| **#7** | handler removed | 38 | **KILLED** (side effect) | "Pending timeout is cancelled when mouse leaves before delay expires" |
| **#8** | rendered value dropped | 40 | **KILLED** (side effect) | "Delay defaults to 200ms" / "Pending timeout is cancelled …" |
| **#9** | condition inverted | 42 | **KILLED** (side effect) | "Delay defaults to 200ms" / "Pending timeout is cancelled …" |
| #10 | class dropped | 45 | OUT-OF-STORY | — position class; no bob test checks tooltip CSS classes |
| **#11** | rendered value dropped | 48 | **KILLED** (side effect) | "Delay defaults to 200ms" |

**Tooltip totals (original `reports/verify-Tooltip.json` triage):**
Survivors: 2 · Equivalent: 0 · Out-of-story: 0 · Gaps: 2  
**After `testgen_verify` (11 mutants):** 9 killed · 2 survived  
Remaining survivors: 0 EQUIVALENT, 1 OUT-OF-STORY (#10 class), 1 GAP (still survives — #5 setIsVisible false)

---

## Grand Totals (Job A)

| Component | verify score | Gaps from original report | Gaps → Killed | Still-surviving GAPs |
|-----------|:-----------:|:-------------------------:|:-------------:|:--------------------:|
| DataTable | 3 / 20 | 3 | 3 | 0 |
| FileUpload | 11 / 20 | 4 | 4 (+ bonus) | 7 (DOM/state coverage) |
| Stepper | 6 / 20 | 4 | 4 | 2 (setActiveStep skips) |
| Tooltip | 9 / 11 | 2 | 2 | 1 (setIsVisible skip) |
| **Total** | **29 / 71** | **13** | **13** | **10** |

All 28 tests in `tests/bob/` pass green on the unmutated components (verified with `TESTGEN_TEST_DIR=./tests/bob npx playwright test`).

---

## Job B — Suspect Audit (Lie-Detector)

Source: `suspects` arrays in every `reports/verify-*.json` not ending in `-bob.json`.

| # | Report | Test title | Mutant ID | Operator | Line | Verdict | Evidence |
|:---:|---|---|:---:|---|:---:|---|---|
| 1 | verify-CharTextarea | "When the text length reaches the maximum, the counter receives a visual indicator class that it is at the limit" | 14 | class dropped | 56 | **FALSE ALARM** | Mutant drops `char-textarea-at-limit` from the `<textarea>` (line 56). The test checks `char-textarea-counter-limit` on the `<span>` counter at line 73 — a separate DOM node with its own conditional. The word "limit" matched `atLimit` on a different element. |
| 2 | verify-Counter | "The counter never displays a value below the minimum or above the maximum" | 6 | guard removed | 36 | **REDUNDANT** | Removing `if (disabled \|\| count <= min) return;` leaves `update(Math.max(count - step, min))` intact (line 37). `Math.max(..., min)` structurally clamps the value; the test's `>= 0` assertion holds on the mutant. |
| 3 | verify-Counter-r4 | "The increment button is disabled when the value reaches the maximum" | 8 | guard removed | 41 | **REAL** | Test loads `variant=disabled` and asserts the increment button is disabled. Button is disabled because `disabled=true` prop, not because `atMax`. Mutant removes the `increment()` function guard — completely irrelevant to the HTML `disabled` attribute. Title claims max-boundary behaviour; test only exercises the `disabled` prop. |
| 4 | verify-Counter-r4 | "The decrement button is disabled when the value reaches the minimum" | 6 | guard removed | 36 | **REAL** | Same issue as #3. Test loads `variant=disabled`; decrement button is disabled due to `disabled=true`. Mutant removes the decrement function's early-return guard; irrelevant to `disabled` attribute. Title claims min-boundary; test only exercises `disabled` prop. |
| 5 | verify-DataTable | "Displays columns: select checkbox, name, email, status, created date, actions" | 14 | rendered value dropped | 115 | **FALSE ALARM** | Test uses `getByRole('columnheader', { name: 'Name' })` — checking static `<th>` header text. Mutant drops `{row.name}` from data cells, not from headers. The "name" word in the test title matched the cell-value identifier but the test checks column headers, not cell content. |
| 6 | verify-Dropdown | "Search input filters options by label" | 18 | rendered value dropped | 91 | **REAL** | Test calls `allTextContents()` to get option labels, uses the last one as the search term, then validates filtered results match. With mutant 18 (`{option.label}` → null) all options render empty; `allTextContents()` returns `["","",""]`; search term is `""`; `""` matches everything; assertion trivially passes. The test never actually verifies that label text drives filtering — it is tautological. |
| 7 | verify-Rating | "The star buttons have descriptive aria-label attributes (e.g. \"3 stars\")" | 15 | rendered value dropped | 56 | **FALSE ALARM** | Mutant drops `{label}` from the visible label `<span data-testid="rating-label">`. Star button `aria-label` attributes are hardcoded as `` `${star} star${star !== 1 ? 's' : ''}` `` (line 69) — completely independent. The test checks star `aria-label`; the "label" word matched the `label` prop name but these are different features. |
| 8 | verify-Tabs | "Tab buttons have proper ARIA roles (tablist, tab)" | 3 | callback argument wrong | 27 | **FALSE ALARM** | Test checks `role="tablist"` and `role="tab"` — static HTML attributes. Mutant changes `onTabChange?.(tabId)` to pass `undefined` instead of `tabId`. Callback argument correctness has nothing to do with ARIA role attributes; "tablist" matched `tabId` superficially. |
| 9 | verify-Tooltip | "Tooltip appears on mouse enter after delay" | 1 | number changed | 14 | **FALSE ALARM** | Test uses `variant=delayed` which explicitly passes `delay=600`. The fake clock advances 700ms total to confirm 600ms delay. Mutant changes the *default* from 200→201. Since the variant overrides the default, the mutation is irrelevant. The test correctly checks delay behaviour via the explicit prop path. |
| 10 | verify-Tooltip | "Delay can be customized via delay prop" | 1 | number changed | 14 | **FALSE ALARM** | Identical analysis to #9 — same test body, same variant, same mutant. Test correctly verifies the explicit `delay` prop is honoured; changing the default has no effect when the prop is provided. |

### Suspect Audit Totals

| Verdict | Count |
|---------|:-----:|
| **REAL** | 3 |
| **FALSE ALARM** | 6 |
| **REDUNDANT** | 1 |
| **Total suspects** | **10** |

### Notes on the 3 REAL lies

1. **Counter-r4 "increment disabled when at maximum" (#3)** and **Counter-r4 "decrement disabled when at minimum" (#4):** Both tests are loaded against `variant=disabled` (a globally-disabled counter). The buttons are disabled because `disabled={disabled || atMax/atMin}` with `disabled=true`. The guard mutations inside the handler functions are completely disconnected from the HTML `disabled` attribute. These tests pass on the mutants because they never exercise the boundary condition their titles claim. They would remain green even if all min/max boundary logic were deleted.

2. **Dropdown "Search input filters options by label" (#6):** The test is self-referential: it reads the current DOM labels, uses one as the filter term, and asserts the DOM still matches. When `{option.label}` is dropped (all labels become `""`), the search term becomes `""`, which matches everything, so all options pass the filter. The test never proves that label text is used as the filter criterion — only that whatever text happens to be in the DOM is consistent with the filter result.
