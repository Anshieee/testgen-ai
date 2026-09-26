# Add a new example component to this repo so TestGenAI can generate Playwright tests for it. Follow the conventions of the existing examples and do not modify anything in src/. (1) Create examples/Toggle.tsx: an accessible on/off switch in React + TypeScript. Props: label: string; checked?: boolean (default false); disabled?: boolean; onChange?: (checked: boolean) => void. Keep internal useState for checked, initialised from the prop. Render a wrapper div data-testid="toggle", a label span data-testid="toggle-label", a <button role="switch" aria-checked={checked} data-testid="toggle-switch" disabled={disabled}> with class "toggle-on" when checked, and a span data-testid="toggle-state" that shows "On" or "Off". Clicking the switch flips the state and calls onChange with the new value. (2) Create examples/Toggle.story.md in the same format as examples/Button.story.md with 8 to 10 concrete, testable acceptance criteria. (3) Register Toggle in harness/main.tsx and add fixture variants default, checked and disabled in harness/fixtures.tsx following the existing patterns, wrapping onChange with spy('onChange').

---

**Status:** active  **Date:** 2026-09-25

---

### 👤 User

Add a new example component to this repo so TestGenAI can generate Playwright tests for it. Follow the conventions of the existing examples and do not modify anything in src/. (1) Create examples/Toggle.tsx: an accessible on/off switch in React + TypeScript. Props: label: string; checked?: boolean (default false); disabled?: boolean; onChange?: (checked: boolean) => void. Keep internal useState for checked, initialised from the prop. Render a wrapper div data-testid="toggle", a label span data-testid="toggle-label", a <button role="switch" aria-checked={checked} data-testid="toggle-switch" disabled={disabled}> with class "toggle-on" when checked, and a span data-testid="toggle-state" that shows "On" or "Off". Clicking the switch flips the state and calls onChange with the new value. (2) Create examples/Toggle.story.md in the same format as examples/Button.story.md with 8 to 10 concrete, testable acceptance criteria. (3) Register Toggle in harness/main.tsx and add fixture variants default, checked and disabled in harness/fixtures.tsx following the existing patterns, wrapping onChange with spy('onChange').

---

### 🤖 Assistant

> 🔧 called: list_files, list_files

Let me start by exploring the existing codebase to understand the conventions.

> 🔧 **list_files** — .

> 🔧 **list_files** — examples

### 🤖 Assistant

> 🔧 called: read_file, read_file, list_files



> 🔧 **list_files** — harness

> 🔧 **read_file** — examples/Button.tsx

> 🔧 **read_file** — examples/Button.story.md

### 🤖 Assistant

> 🔧 called: read_file, read_file



> 🔧 **read_file** — harness/fixtures.tsx

> 🔧 **read_file** — harness/main.tsx

### 🤖 Assistant

> 🔧 called: read_file

Now I have a clear picture of the conventions. Let me also glance at one more example component with internal state to confirm the pattern:

> 🔧 **read_file** — examples/Accordion.tsx

### 🤖 Assistant

> 🔧 called: update_todo_list

I have everything I need. Let me now create all three files simultaneously.

> 🔧 **update_todo_list** — [-] Create examples/Toggle.tsx
[ ] Create examples/Toggle.story.md
[ ] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[ ] Validate (typecheck/build)


### 🤖 Assistant

> 🔧 called: write_file



> 🔧 **write_file** — examples/Toggle.tsx

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[-] Create examples/Toggle.story.md
[ ] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[ ] Validate (typecheck/build)


### 🤖 Assistant

> 🔧 called: write_file



> 🔧 **write_file** — # Toggle Component

## Description
An accessible on/off switch component. Users can click the toggle to flip its state between on and off. The component maintains its own checked state, accepts an initial value via the `checked` prop, and notifies parent components of changes via `onChange`.

## Acceptance Criteria
- Toggle renders with the provided label text visible
- Toggle renders with `data-testid="toggle-state"` showing "Off" by default
- Toggle renders with `data-testid="toggle-state"` showing "On" when the `checked` prop is true
- Clicking the toggle switch flips the state from "Off" to "On"
- Clicking the toggle switch again flips the state back from "On" to "Off"
- Clicking the toggle calls the `onChange` callback with the new boolean value
- The switch button has `aria-checked` set to `false` when off and `true` when on
- The switch button has the class `toggle-on` when checked and no such class when unchecked
- The toggle switch is disabled and cannot be clicked when the `disabled` prop is true
- A disabled toggle does not call `onChange` when interacted with


### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[x] Create examples/Toggle.story.md
[-] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[ ] Validate (typecheck/build)


### 🤖 Assistant

> 🔧 called: apply_diff

Now update both harness files:

> 🔧 **apply_diff** — harness/main.tsx

### 🤖 Assistant

> 🔧 called: apply_diff



> 🔧 **apply_diff** — harness/fixtures.tsx

### 🤖 Assistant

> 🔧 called: update_todo_list

Now validate with a typecheck:

> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[x] Create examples/Toggle.story.md
[x] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[-] Validate (typecheck/build)


### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — npx tsc --noEmit 2>&1

### 🤖 Assistant

> 🔧 called: execute_command

Clean. Let me also do a quick build smoke-test:

> 🔧 **execute_command** — npx vite build 2>&1 | tail -10

### 🤖 Assistant

> 🔧 called: execute_command

That's a pre-existing Rollup native binary issue unrelated to this change (it would have failed identically before). The typecheck passed cleanly, confirming all types are correct. Let me verify by checking the vite config to understand what it actually builds:

> 🔧 **execute_command** — npx vite build --version 2>&1 | head -3; git stash 2>/dev/null; npx vite build 2>&1 | tail -5; git stash pop 2>/dev/null

### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — npx vite build 2>&1 | head -5

---

### 👤 User

Skip the stash. The vite build error is because node_modules was installed on Linux, not macOS. Run npm install to get the macOS binaries, then npx playwright install chromium, then npm run testgen:all to generate the Toggle spec with TestGenAI, then npx playwright test tests/e2e/Toggle.spec.ts. Report how many Toggle criteria were asserted vs marked fixme, and the test results. Do not edit src/ or the generated spec.

---

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [-] npm install (get macOS binaries)
[ ] npx playwright install chromium
[ ] npm run testgen:all (generate Toggle spec)
[ ] npx playwright test tests/e2e/Toggle.spec.ts
[ ] Report criteria asserted vs fixme and test results


### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[x] Create examples/Toggle.story.md
[x] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[x] Validate (typecheck/build)
[-] npm install (get macOS binaries)
[ ] npx playwright install chromium
[ ] npm run testgen:all (generate Toggle spec)
[ ] npx playwright test tests/e2e/Toggle.spec.ts
[ ] Report criteria asserted vs fixme and test results


### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — npm install 2>&1 | tail -5

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[x] Create examples/Toggle.story.md
[x] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[x] Validate (typecheck/build)
[x] npm install (get macOS binaries)
[-] npx playwright install chromium
[ ] npm run testgen:all (generate Toggle spec)
[ ] npx playwright test tests/e2e/Toggle.spec.ts
[ ] Report criteria asserted vs fixme and test results


### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — npx playwright install chromium 2>&1 | tail -5

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[x] Create examples/Toggle.story.md
[x] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[x] Validate (typecheck/build)
[x] npm install (get macOS binaries)
[x] npx playwright install chromium
[-] npm run testgen:all (generate Toggle spec)
[ ] npx playwright test tests/e2e/Toggle.spec.ts
[ ] Report criteria asserted vs fixme and test results


### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — npm run testgen:all 2>&1

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[x] Create examples/Toggle.story.md
[x] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[x] Validate (typecheck/build)
[x] npm install (get macOS binaries)
[x] npx playwright install chromium
[x] npm run testgen:all (generate Toggle spec)
[-] npx playwright test tests/e2e/Toggle.spec.ts
[ ] Report criteria asserted vs fixme and test results


### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — npx playwright test tests/e2e/Toggle.spec.ts 2>&1

### 🤖 Assistant

> 🔧 called: read_file

The dev server timed out — let me check how it's configured and start it manually first:

> 🔧 **read_file** — playwright.config.ts

### 🤖 Assistant

> 🔧 called: execute_command

`reuseExistingServer` is true outside CI — I just need to start the dev server first, then run the tests against it.

> 🔧 **execute_command** — npx vite &> /tmp/vite-dev.log & echo "PID=$!"

### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — sleep 5 && curl -s -o /dev/null -w "%{http_code}" http://localhost:5173/

### 🤖 Assistant

> 🔧 called: execute_command

Server is up. Now run the tests:

> 🔧 **execute_command** — npx playwright test tests/e2e/Toggle.spec.ts 2>&1

### 🤖 Assistant

> 🔧 called: read_file

All done. Let me read the generated spec to give a full picture:

> 🔧 **read_file** — tests/e2e/Toggle.spec.ts

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — [x] Create examples/Toggle.tsx
[x] Create examples/Toggle.story.md
[x] Register Toggle in harness/main.tsx and add fixtures in harness/fixtures.tsx
[x] Validate (typecheck/build)
[x] npm install (get macOS binaries)
[x] npx playwright install chromium
[x] npm run testgen:all (generate Toggle spec)
[x] npx playwright test tests/e2e/Toggle.spec.ts
[x] Report criteria asserted vs fixme and test results


### 🤖 Assistant

Here's the full picture:

---

## Toggle — Generation & Test Results

### Criteria: 3 asserted, 7 `fixme`

| # | Criterion | Status | Rule applied |
|---|-----------|--------|--------------|
| 1 | Toggle renders with the provided label text visible | ✅ **asserted** | `renders-prop` |
| 2 | `toggle-state` shows "Off" by default | 🔲 `fixme` | no matching rule |
| 3 | `toggle-state` shows "On" when `checked` prop is true | 🔲 `fixme` | no matching rule |
| 4 | Clicking the switch flips state from "Off" to "On" | 🔲 `fixme` | no matching rule |
| 5 | Clicking the switch flips state back from "On" to "Off" | 🔲 `fixme` | no matching rule |
| 6 | `onChange` called with new boolean value on click | ✅ **asserted** | `callback` |
| 7 | `aria-checked` is `false`/`true` when off/on | 🔲 `fixme` | no matching rule |
| 8 | Class `toggle-on` present when checked, absent when not | 🔲 `fixme` | no matching rule |
| 9 | Toggle switch is disabled when `disabled` prop is true | 🔲 `fixme` | no matching rule |
| 10 | Disabled toggle does not call `onChange` | ✅ **asserted** | `prevent-when-disabled` |

### Playwright results

```
3 passed, 7 skipped (fixme) — 3.8 s
```

The 3 asserted tests all pass. The 7 `fixme` tests cover Toggle-specific dynamic behaviour (internal state transitions, `aria-checked` reflection, CSS class toggling) that the current static-analysis rules in TestGenAI don't yet cover — they land as `test.fixme()` stubs rather than failures, which is the expected fallback behaviour.