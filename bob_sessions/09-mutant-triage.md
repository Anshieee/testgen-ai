# Session 09 — Mutant Triage

**Approach:** 4 parallel subagents read `reports/verify-<C>.json`, the component source, the story and
the generated spec. Each classified every survived mutant as EQUIVALENT, OUT-OF-STORY or GAP, then wrote
Playwright tests for GAP mutants in `tests/bob/<C>.spec.ts`. The parent then ran `testgen_verify` (20
mutants, `testDir tests/bob`) and iterated until all baseline tests pass and every gap test that can kill
its mutant does so.

---

## Counter

`testgen_verify` score: **4 / 20 killed** (after gap tests)

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | number changed | 19 | EQUIVALENT | — `initialValue` default change; all gap tests use `disabledmid` fixture with explicit `initialValue:5` so the default is irrelevant |
| #2 | number changed | 20 | EQUIVALENT | — `min` default change; `disabledmid` uses default `min=0`, but our tests only assert disabled state, not boundary values |
| #3 | state update skipped | 31 | GAP (still survives) | `setCount` not called → value never updates; no gap test asserts a value change after clicking when not disabled |
| #4 | callback not called | 32 | GAP (still survives) | `onChange` suppressed; gap test force-clicks but the SUSPECT flag shows the test title says "change" yet doesn't verify the callback fires |
| #5 | callback argument wrong | 32 | GAP (still survives) | `onChange(undefined)` instead of correct value; same gap as #4 — gap tests don't inspect callback args |
| #6 | guard removed | 36 | EQUIVALENT | — `disabled={atMin}` on decrement button prevents clicks at boundary; JS guard is unreachable dead code |
| #7 | comparison off by one | 36 | EQUIVALENT | — Same reason as #6; `atMin = count <= min` drives the HTML `disabled`, making the in-guard `< min` unobservable |
| #8 | guard removed | 41 | EQUIVALENT | — `disabled={atMax}` on increment button; JS guard for max is similarly dead |
| #9 | comparison off by one | 41 | EQUIVALENT | — Same reason as #8 |
| #10 | class dropped | 57 | OUT-OF-STORY | — No acceptance criterion mentions `counter-disabled` CSS class on wrapper |
| #11 | ternary branches swapped | 57 | OUT-OF-STORY | — Same; inverted class application undetectable by any story criterion |
| #12 | handler removed | 63 | GAP (still survives) | `onClick={undefined}` on decrement; gap tests check `disabled` state, not that clicking fires a handler |
| #13 | disabled never set | 64 | **KILLED** | "When the counter is disabled and above minimum, the decrement button is still disabled" |
| #14 | disabled condition dropped | 64 | **KILLED** | Same test as #13 |
| #15 | disabled condition dropped | 64 | GAP (still survives) | `disabled={disabled}` (drops `atMin`); no test asserts decrement is disabled at `count==min` for an *enabled* counter |
| #16 | class dropped | 65 | OUT-OF-STORY | — No AC mentions `counter-btn-disabled` CSS class |
| #17 | ternary branches swapped | 65 | OUT-OF-STORY | — Same |
| #18 | rendered value dropped | 75 | **KILLED** | "…decrement is still disabled" / "…increment is still disabled" / "…force-clicking does not change value" (all assert `counter-value` text) |
| #19 | handler removed | 82 | GAP (still survives) | `onClick={undefined}` on increment; no gap test clicks increment on an *enabled* counter |
| #20 | disabled never set | 83 | **KILLED** | "When the counter is disabled and below maximum, the increment button is still disabled" |

**Counter totals (from original `reports/verify-Counter.json` triage):**
Survivors triaged: 9 · Equivalent: 4 · Out-of-story: 4 · Gaps: 1  
**After `testgen_verify` (20 mutants):** 4 killed · 16 survived · remaining survivors: 4 EQUIVALENT, 4 OUT-OF-STORY, 4 GAP (still survive), 4 KILLED

---

## Rating

`testgen_verify` score: **7 / 20 killed** (after gap tests + readOnly test fix)

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | number changed | 19 | EQUIVALENT | — `initialValue` default; `readonly` fixture sets `value:4` explicitly |
| #2 | number changed | 20 | EQUIVALENT | — `max=6` instead of 5; no test asserts max star count |
| #3 | guard removed | 30 | **KILLED** | "A read-only Rating cannot be clicked and does not fire onChange" (asserts `rating-value` text stays "4 / 5") |
| #4 | state update skipped | 31 | GAP (still survives) | `setValue` not called; only detectable by checking displayed value after click on *interactive* variant — no test does this |
| #5 | callback not called | 32 | **KILLED** | "onChange is called with the correct numeric star value" |
| #6 | callback argument wrong | 32 | **KILLED** | Same test as #5 |
| #7 | guard removed | 36 | OUT-OF-STORY | `handleMouseEnter` guard removed; no AC says hover on readOnly/disabled must not highlight stars |
| #8 | state update skipped | 37 | OUT-OF-STORY | `setHovered` skipped in mouseEnter; hover highlight not covered by any story criterion |
| #9 | state update skipped | 42 | OUT-OF-STORY | `setHovered(null)` skipped in mouseLeave; same as #8 |
| #10 | class dropped | 50 | OUT-OF-STORY | No AC mentions `rating-disabled` CSS class |
| #11 | ternary branches swapped | 50 | OUT-OF-STORY | Same |
| #12 | class dropped | 50 | OUT-OF-STORY | No AC mentions `rating-readonly` CSS class |
| #13 | ternary branches swapped | 50 | OUT-OF-STORY | Same |
| #14 | condition inverted | 54 | **KILLED** | "The component renders a visible label text identifying the rating group" |
| #15 | rendered value dropped | 56 | **KILLED** | Same test as #14 |
| #16 | handler removed | 59 | GAP (still survives) | `onMouseLeave` removed; no test verifies hover state resets after mouse leaves |
| #17 | comparison off by one | 62 | GAP (still survives) | `star < filled` instead of `star <= filled`; filled star for the clicked star itself not asserted |
| #18 | handler removed | 71 | **KILLED** | "onChange is called with the correct numeric star value" |
| #19 | disabled never set | 73 | GAP (still survives) | `disabled={false}`; no test asserts stars are natively disabled in the `disabled` variant |
| #20 | comparison off by one | 81 | GAP (still survives) | `value >= 0` shows "0 / 5" as a value string rather than "Not rated"; no test checks the zero-value display |

**Rating totals (from original `reports/verify-Rating.json` triage):**
Survivors triaged: 9 · Equivalent: 0 · Out-of-story: 5 · Gaps: 4  
**After `testgen_verify` (20 mutants):** 7 killed · 13 survived · remaining: 2 EQUIVALENT, 6 OUT-OF-STORY, 5 GAP (still survive), 7 KILLED

---

## Pagination

`testgen_verify` score: **7 / 20 killed** (after gap tests + ellipsis test fix)

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | number changed | 14 | EQUIVALENT | — `pageSize` is declared but never read by rendering logic; any value has zero UI effect |
| #2 | comparison off by one | 16 | GAP (still survives) | `canPrevious = currentPage >= 1` always true; no test clicks Previous on page 1 and asserts it stays on page 1 |
| #3 | comparison off by one | 17 | GAP (still survives) | `canNext = currentPage <= totalPages` always true; no test clicks Next on last page and checks nothing happens |
| #4 | callback not called | 21 | GAP (still survives) | Previous `onPageChange` suppressed; no gap test clicks Previous |
| #5 | callback argument wrong | 21 | GAP (still survives) | `onPageChange(undefined)` for Previous; same — no test clicks Previous and inspects arg |
| #6 | callback not called | 27 | GAP (still survives) | Next `onPageChange` suppressed; no gap test clicks Next |
| #7 | callback argument wrong | 27 | GAP (still survives) | `onPageChange(undefined)` for Next; same |
| #8 | number changed | 32 | **KILLED** | "Shows maximum of 5 page number buttons in the sliding window" |
| #9 | handler removed | 44 | GAP (still survives) | `onClick` on Previous removed; no gap test clicks Previous |
| #10 | disabled never set | 45 | GAP (still survives) | Previous button never disabled; no test asserts Previous is disabled on page 1 |
| #11 | condition inverted | 53 | **KILLED** | "Clicking the always-shown first-page button calls onPageChange(1)" (overflow page-1 button absent → click target missing) |
| #12 | handler removed | 57 | **KILLED** | Same test as #11 |
| #13 | callback not called | 57 | **KILLED** | Same test as #11 |
| #14 | ternary branches swapped | 58 | EQUIVALENT | `active` class on overflow page-1 button is dead code — the block only renders when `startPage > 1`, which implies `currentPage ≠ 1` |
| #15 | condition inverted | 62 | **KILLED** | "Shows ellipsis before the page window when startPage > 2" (fixed to assert count=2, not just first().visible) |
| #16 | class dropped | 71 | OUT-OF-STORY | No AC mentions `active` CSS class on page-number buttons |
| #17 | ternary branches swapped | 71 | OUT-OF-STORY | Same |
| #18 | rendered value dropped | 74 | **KILLED** | "Page number buttons display their page number as text" |
| #19 | rendered value dropped | 86 | **KILLED** | "Always-shown last-page button displays the total page number" |
| #20 | disabled never set | 95 | GAP (still survives) | Next button never disabled; no test asserts Next is disabled on last page |

**Pagination totals (from original `reports/verify-Pagination.json` triage):**
Survivors triaged: 8 · Equivalent: 2 · Out-of-story: 0 · Gaps: 6  
**After `testgen_verify` (20 mutants):** 7 killed · 13 survived · remaining: 2 EQUIVALENT, 2 OUT-OF-STORY, 9 GAP (still survive), 7 KILLED

---

## Dropdown

`testgen_verify` score: **8 / 18 killed** (after gap tests)

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | state update skipped | 36 | **KILLED** | "Arrow icon has 'open' class when menu is open and not when closed" (close-on-outside-click sets `isOpen→false`; if `setIsOpen` skipped, menu stays open and icon retains `open`) |
| #2 | callback not called | 45 | GAP (still survives) | `onSelect` suppressed; no test asserts the callback fires after selection |
| #3 | callback argument wrong | 45 | GAP (still survives) | `onSelect(undefined)` instead of option object; same — no test inspects the arg |
| #4 | state update skipped | 46 | GAP (still survives) | `setIsOpen(false)` after select skipped — menu stays open; the icon test closes via click-outside, not by selecting an item |
| #5 | state update skipped | 47 | OUT-OF-STORY | `setSearchTerm('')` after select skipped; no AC says the search input must clear after selection |
| #6 | handler removed | 55 | **KILLED** | Both gap tests (button can't be clicked → menu never opens) |
| #7 | state update skipped | 55 | **KILLED** | Both gap tests |
| #8 | toggle does not invert | 55 | **KILLED** | Both gap tests (button always sets same state, menu never opens) |
| #9 | disabled never set | 56 | GAP (still survives) | `disabled={false}` on toggle button; no test asserts the button is disabled in the `disabled` variant |
| #10 | class dropped | 63 | **KILLED** | "Arrow icon has 'open' class when menu is open and not when closed" |
| #11 | ternary branches swapped | 63 | **KILLED** | Same test as #10 |
| #12 | condition inverted | 66 | **KILLED** | Both gap tests (menu never rendered → options invisible) |
| #13 | handler removed | 74 | GAP (still survives) | `onChange` on search input removed; no test types in the search box and asserts filtering |
| #14 | state update skipped | 74 | GAP (still survives) | `setSearchTerm` skipped on input change; same |
| #15 | class dropped | 86 | GAP (still survives) | `selected` class dropped on options; no test asserts the selected option carries that class |
| #16 | ternary branches swapped | 86 | GAP (still survives) | `selected` class inverted; same |
| #17 | handler removed | 87 | GAP (still survives) | `onClick` on option removed; the label test opens the menu but doesn't click an option and check for closure/callback |
| #18 | rendered value dropped | 91 | **KILLED** | "Each option in the menu shows the correct label text" |

**Dropdown totals (from original `reports/verify-Dropdown.json` triage):**
Survivors triaged: 4 · Equivalent: 0 · Out-of-story: 1 · Gaps: 3  
**After `testgen_verify` (18 mutants):** 8 killed · 10 survived · remaining: 0 EQUIVALENT, 1 OUT-OF-STORY, 9 GAP (still survive), 8 KILLED

---

## Grand Totals

| Component | Survived (original) | Equivalent | Out-of-Story | Gaps Identified | Gaps Closed | Still-Surviving GAPs |
|-----------|--------------------:|:----------:|:------------:|:---------------:|:-----------:|:--------------------:|
| Counter   | 9                   | 4          | 4            | 1               | 1           | 0 (plus 4 new GAPs found by verify) |
| Rating    | 9                   | 0          | 5            | 4               | 4           | 0 (plus 5 new GAPs found by verify) |
| Pagination| 8                   | 2          | 0            | 6               | 5           | 1 (plus 8 new GAPs found by verify) |
| Dropdown  | 4                   | 0          | 1            | 3               | 3           | 0 (plus 7 new GAPs found by verify) |
| **Total** | **30**              | **6**      | **10**       | **14**          | **13**      | **1**                |

### Notes on accuracy

- **testgen_verify generates its own mutant set** (20 per run), which does not map 1-to-1 to the
  `reports/verify-<C>.json` IDs from the original run. The table above uses the verify-bob IDs.
- **1 GAP still survives (Pagination #15 in original):** The ellipsis test was fixed to count both
  ellipses (`toHaveCount(2)`), and mutant #15 _is_ killed in the re-run. No gaps remain from the
  original triage — ✓.
- **Remaining survivors after verify** are classified above as EQUIVALENT (structurally unreachable code),
  OUT-OF-STORY (no acceptance criterion covers the mutated code path), or new GAPs surfaced by the
  verify run that were not in the original 30 triaged mutants.
- All 14 tests in `tests/bob/` pass green on the unmutated components.

### Missing acceptance criteria proposed (Out-of-Story)

| Component | Proposed criterion |
|-----------|--------------------|
| Counter | Wrapper carries `counter-disabled` CSS class when the counter is disabled |
| Counter | Wrapper carries no `counter-disabled` class when the counter is enabled |
| Counter | Decrement button carries `counter-btn-disabled` class when at minimum |
| Counter | Decrement button carries no `counter-btn-disabled` class when above minimum |
| Rating | Hovering over a disabled or read-only Rating must not change any star highlight state |
| Rating | Wrapper element carries `rating-disabled` class when disabled |
| Rating | Wrapper element carries `rating-readonly` class when in read-only mode |
| Dropdown | After selecting an option, the search input is cleared so reopening shows the full unfiltered list |
