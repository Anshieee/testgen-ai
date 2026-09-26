# Session 11 — Mutant Triage: Remaining Components

**Approach:** 6 parallel subagents performed initial triage (reading `reports/verify-<C>.json`,
`examples/<C>.tsx`, `examples/<C>.story.md`, `tests/e2e/<C>.spec.ts`). The parent then ran
`testgen_verify` (20 mutants, `testDir tests/bob`) for each component, iterated until every GAP
test either kills its target mutant or is reclassified, and confirmed all bob tests pass green on
the unmutated components.

**Note on left-over files:** Subagents created `examples/SearchBox.tsx.bak`,
`examples/SearchBox.tsx.tmp`, and `examples/Toggle.tsx.bak` while experimenting. These were NOT
created by the parent and examples/ was not restored by hand — `testgen_verify` restores the
component file itself. The `.bak`/`.tmp` files can be deleted at any time; they are inert.

---

## Tabs

`testgen_verify` score: **10 / 10 killed**

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | state update skipped | 26 | **KILLED** | "Clicking a tab makes its content panel visible" |
| #2 | callback not called | 27 | **KILLED** | "onTabChange is called with the id of the clicked tab" |
| #3 | callback argument wrong | 27 | **KILLED** | "onTabChange is called with the id of the clicked tab" |
| #4 | disabled never set | 42 | **KILLED** | "Disabled tab button is natively disabled" |
| #5 | handler removed | 43 | **KILLED** | "onTabChange is called with the id of the clicked tab" |
| #6 | class dropped | 44 | **KILLED** | "Active tab button has the active CSS class" |
| #7 | ternary branches swapped | 44 | **KILLED** | "Active class moves to the clicked tab" |
| #8 | class dropped | 44 | **KILLED** | "Disabled tab button has the disabled CSS class" |
| #9 | ternary branches swapped | 45 | **KILLED** | "Disabled tab button has the disabled CSS class" |
| #10 | rendered value dropped | 48 | **KILLED** | "Each tab button displays its label text" |

**Totals:** 10 mutants · 0 EQUIVALENT · 0 OUT-OF-STORY · 10 GAP (all killed) · 10 KILLED

---

## SearchBox

`testgen_verify` score: **20 / 20 killed**

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | state update skipped | 24 | **KILLED** | "Typing updates the displayed value in the input" |
| #2 | callback not called | 25 | **KILLED** | "Typing calls onChange with the new text" |
| #3 | callback argument wrong | 25 | **KILLED** | "Typing calls onChange with the new text" |
| #4 | callback not called | 30 | **KILLED** | "Pressing Enter calls onSearch with the current value" |
| #5 | callback argument wrong | 30 | **KILLED** | "Pressing Enter calls onSearch with the current value" |
| #6 | callback not called | 35 | **KILLED** | "Clicking the Search button calls onSearch with the current value" |
| #7 | callback argument wrong | 35 | **KILLED** | "Clicking the Search button calls onSearch with the current value" |
| #8 | state update skipped | 39 | **KILLED** | "Clicking the clear button empties the input" |
| #9 | callback not called | 40 | **KILLED** | "Clicking the clear button calls onChange with an empty string" |
| #10 | callback argument wrong | 40 | **KILLED** | "Clicking the clear button calls onChange with an empty string" |
| #11 | callback not called | 41 | **KILLED** | "Clicking the clear button calls onClear" |
| #12 | disabled never set | 51 | **KILLED** | "When disabled, the search input is disabled" |
| #13 | handler removed | 52 | **KILLED** | "Typing updates the displayed value in the input" |
| #14 | handler removed | 53 | **KILLED** | "Pressing Enter calls onSearch with the current value" |
| #15 | condition inverted | 57 | **KILLED** | "When the disabled prop is true, the clear button is disabled when it is visible" |
| #16 | comparison off by one | 57 | **KILLED** | "Clear button is not visible when the input is empty" |
| #17 | handler removed | 60 | **KILLED** | "Clicking the clear button empties the input" |
| #18 | disabled never set | 61 | **KILLED** | "When the disabled prop is true, the clear button is disabled when it is visible" |
| #19 | handler removed | 70 | **KILLED** | "Clicking the Search button calls onSearch with the current value" |
| #20 | disabled never set | 71 | **KILLED** | "When disabled, the Search button is disabled" |

**New fixture added:** `SearchBox.disabledWithValue` (`initialValue: 'hello'`, `disabled: true`) — needed to make the clear button visible while also disabled.

**Totals:** 20 mutants · 0 EQUIVALENT · 0 OUT-OF-STORY · 20 GAP (all killed) · 20 KILLED

---

## CharTextarea

`testgen_verify` score: **14 / 20 killed** (6 survive: 2 EQUIVALENT, 4 OUT-OF-STORY)

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | comparison off by one | 28 | **KILLED** | "Counter gets at-limit class when character count equals maxLength" |
| #2 | guard removed | 31 | EQUIVALENT | `if(disabled)return` in handleChange — textarea is natively disabled; browser never fires onChange |
| #3 | state update skipped | 33 | **KILLED** | "Typing updates the displayed value" |
| #4 | callback not called | 34 | **KILLED** | "Typing calls onChange with the typed value" |
| #5 | callback argument wrong | 34 | **KILLED** | "Typing calls onChange with the typed value" |
| #6 | guard removed | 38 | EQUIVALENT | `if(disabled)return` in handleClear — clear button carries `disabled={disabled\|\|...}`; onClick never fires |
| #7 | state update skipped | 39 | **KILLED** | "Clicking Clear removes all text" |
| #8 | callback not called | 40 | **KILLED** | "Clicking Clear calls onChange with an empty string" |
| #9 | callback argument wrong | 40 | **KILLED** | "Clicking Clear calls onChange with an empty string" |
| #10 | class dropped | 46 | OUT-OF-STORY | `char-textarea-disabled` wrapper class — no story criterion covers the wrapper's CSS class |
| #11 | ternary branches swapped | 46 | OUT-OF-STORY | Same as #10 |
| #12 | disabled never set | 52 | **KILLED** | "When disabled, the textarea is natively disabled" |
| #13 | handler removed | 53 | **KILLED** | "Typing updates the displayed value" |
| #14 | class dropped | 56 | OUT-OF-STORY | `char-textarea-at-limit` on textarea *field* — story says "the counter receives a visual indicator class"; the field's own class is not mentioned |
| #15 | ternary branches swapped | 56 | OUT-OF-STORY | Same as #14 |
| #16 | handler removed | 64 | **KILLED** | "Clicking Clear removes all text" |
| #17 | disabled condition dropped | 65 | **KILLED** | "When the disabled prop is true, the Clear button is disabled even when there is existing text" |
| #18 | disabled never set | 65 | **KILLED** | "When the disabled prop is true, the Clear button is disabled even when there is existing text" |
| #19 | disabled condition dropped | 65 | **KILLED** | "Clear button is disabled when the textarea is empty" |
| #20 | rendered value dropped | 76 | **KILLED** | "Counter shows remaining/max correctly" |

**New fixture added:** `CharTextarea.disabledWithText` (`disabled: true`, `initialValue: 'hi'`) — needed to distinguish the `disabled` flag from the `value.length === 0` condition on the clear button.

**Totals:** 20 mutants · 2 EQUIVALENT · 4 OUT-OF-STORY · 14 GAP (all killed) · 14 KILLED

---

## Accordion

`testgen_verify` score: **9 / 9 killed**

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | state update skipped | 34 | **KILLED** | (existing e2e) |
| #2 | callback not called | 35 | **KILLED** | (existing e2e) |
| #3 | callback argument wrong | 35 | **KILLED** | "onItemToggle is called with the toggled item id" |
| #4 | handler removed | 45 | **KILLED** | (existing e2e) |
| #5 | rendered value dropped | 49 | **KILLED** | "Each accordion button displays the item title text" |
| #6 | class dropped | 51 | **KILLED** | "Accordion icon gains the expanded class when the item is expanded" |
| #7 | ternary branches swapped | 51 | **KILLED** | "Accordion icon loses the expanded class when the item is collapsed again" |
| #8 | condition inverted | 58 | **KILLED** | "Content panel is shown only when the item is expanded" |
| #9 | rendered value dropped | 64 | **KILLED** | "Expanded accordion panel displays the item content text" |

**Totals:** 9 mutants · 0 EQUIVALENT · 0 OUT-OF-STORY · 6 GAP (all killed in 2 verify rounds) · 9 KILLED

---

## LoginForm

`testgen_verify` score: **16 / 16 killed**

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | state update skipped | 18 | **KILLED** | "Form clears the error message when a new submit attempt starts" |
| #2 | state update skipped | 21 | **KILLED** | "Form shows 'Email and password are required' when submitted with empty fields" |
| #3 | state update skipped | 26 | **KILLED** | "Form shows 'Invalid email format' error for a value without @ sign" |
| #4 | callback not called | 30 | **KILLED** | "Form calls onSubmit with the typed email and password" |
| #5 | callback argument wrong | 30 | **KILLED** | "Form calls onSubmit with the typed email and password" |
| #6 | handler removed | 34 | **KILLED** | "Form shows 'Invalid email format'…" (form submit handler removed) |
| #7 | handler removed | 42 | **KILLED** | "Form shows 'Invalid email format'…" (email onChange removed) |
| #8 | state update skipped | 42 | **KILLED** | "Form shows 'Invalid email format'…" (setEmail skipped) |
| #9 | disabled never set | 43 | **KILLED** | "Email input is disabled when isLoading is true" |
| #10 | handler removed | 54 | **KILLED** | "Form shows 'Invalid email format'…" (password onChange removed) |
| #11 | state update skipped | 54 | **KILLED** | "Form shows 'Invalid email format'…" (setPassword skipped) |
| #12 | disabled never set | 55 | **KILLED** | "Password input is disabled when isLoading is true" |
| #13 | condition inverted | 59 | **KILLED** | "Form shows 'Invalid email format'…" (error condition inverted) |
| #14 | rendered value dropped | 59 | **KILLED** | "Form shows 'Invalid email format'…" (error text dropped) |
| #15 | disabled never set | 64 | **KILLED** | "Submit button is disabled when isLoading is true" |
| #16 | ternary branches swapped | 66 | **KILLED** | "Submit button shows 'Logging in...' text when isLoading is true" |

**Note:** All LoginForm tests use `form.dispatchEvent(new Event('submit', …))` to bypass
the browser's native `type="email"` constraint validation, so `handleSubmit` is actually reached
and JS-level validation paths are exercised.

**Totals:** 16 mutants · 0 EQUIVALENT · 0 OUT-OF-STORY · 8 GAP (all killed) · 16 KILLED

---

## Toggle

`testgen_verify` score: **7 / 8 killed** (1 EQUIVALENT survives)

| Mutant | Operator | Line | Verdict | Test that now kills it |
|--------|----------|------|---------|------------------------|
| #1 | guard removed | 19 | EQUIVALENT | `if(disabled)return` in handleClick — button carries `disabled={disabled}`; browser never dispatches onClick to a disabled button. Dead code. |
| #2 | state update skipped | 21 | **KILLED** | "Clicking the toggle flips the state text from Off to On" |
| #3 | callback not called | 22 | **KILLED** | "onChange is called with `true` when toggling from off to on" |
| #4 | callback argument wrong | 22 | **KILLED** | "onChange is called with `true` when toggling from off to on" |
| #5 | rendered value dropped | 28 | **KILLED** | "Toggle renders with the provided label text visible" |
| #6 | disabled never set | 34 | **KILLED** | "Toggle switch button is natively disabled when disabled prop is true" |
| #7 | handler removed | 35 | **KILLED** | "onChange is called with `true` when toggling from off to on" |
| #8 | ternary branches swapped | 39 | **KILLED** | "onChange is called with `false` when toggling from on to off" |

**Totals:** 8 mutants · 1 EQUIVALENT · 0 OUT-OF-STORY · 6 GAP (all killed) · 7 KILLED

---

## Grand Totals

| Component   | Mutants | EQUIVALENT | OUT-OF-STORY | GAP (killed) | Final score |
|-------------|--------:|:----------:|:------------:|:------------:|:-----------:|
| Tabs        | 10      | 0          | 0            | 10 / 10      | **10/10**   |
| SearchBox   | 20      | 0          | 0            | 20 / 20      | **20/20**   |
| CharTextarea| 20      | 2          | 4            | 14 / 14      | **14/20**   |
| Accordion   | 9       | 0          | 0            | 9 / 9        | **9/9**     |
| LoginForm   | 16      | 0          | 0            | 16 / 16      | **16/16**   |
| Toggle      | 8       | 1          | 0            | 7 / 7        | **7/8**     |
| **Total**   | **83**  | **3**      | **4**        | **76 / 76**  | **76/83**   |

All 55 bob tests pass green on the unmutated components (verified with Playwright).

---

## OUT-OF-STORY Behaviours — Proposed Acceptance Criteria

| Component | Behaviour not in story | Proposed acceptance criterion to add |
|-----------|------------------------|--------------------------------------|
| CharTextarea | Wrapper `<div>` carries `char-textarea-disabled` CSS class when `disabled=true` | When the disabled prop is true, the outer wrapper carries the CSS class `char-textarea-disabled` |
| CharTextarea | Wrapper carries no `char-textarea-disabled` class when not disabled | When the disabled prop is false, the outer wrapper does not carry the class `char-textarea-disabled` |
| CharTextarea | `<textarea>` field carries `char-textarea-at-limit` CSS class when at the character limit | When the character count reaches the maximum, the textarea field itself carries the class `char-textarea-at-limit` |
| CharTextarea | `<textarea>` field carries no `char-textarea-at-limit` class below the limit | When the character count is below the maximum, the textarea field does not carry the class `char-textarea-at-limit` |
