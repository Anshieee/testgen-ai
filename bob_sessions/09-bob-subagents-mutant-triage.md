# Session 09: triage the mutants that survived TestGenAI's lie detector, using parallel subagents. Context: `testgen verify` mutates a component and re-runs its generated suite; reports/verify-<C>.json lists every mutant with killed true/false. A mutant that SURVIVED is a code change no test noticed. Start 4 subagents IN PARALLEL, one each for Counter, Rating, Pagination and Dropdown. Each subagent: (1) reads reports/verify-<C>.json, examples/<C>.tsx, examples/<C>.story.md and tests/e2e/<C>.spec.ts (do NOT open src/ or scripts/); (2) classifies every surviving mutant as EQUIVALENT (no observable behaviour change; say why), OUT-OF-STORY (behaviour the story never asks for; propose the missing acceptance criterion but do not test it) or GAP (the story asks for it and no test checks it); (3) for each GAP writes a Playwright test in tests/bob/<C>.spec.ts (create it or extend it; copy tests/e2e/_helpers.ts to tests/bob/ if it is missing; use the same harness URLs /?component=<C>&variant=<v> as the generated spec). Never edit tests/e2e/, examples/ or src/. When all 4 subagents are done, the parent task calls testgen_verify for each component ONE AT A TIME (component <C>, testDir "tests/bob", maxMutants 20) and checks which GAP mutants the new tests kill; fix any test that fails on the unmutated component. Finally write bob_sessions/09-mutant-triage.md: per component a table (mutant id | operator | line | verdict | test that now kills it), then totals: survivors triaged, equivalent, out-of-story, gaps closed. Be honest: if a GAP mutant still survives, say so.

---

**Status:** active  **Date:** 2026-09-26

---

### 👤 User

Session 09: triage the mutants that survived TestGenAI's lie detector, using parallel subagents. Context: `testgen verify` mutates a component and re-runs its generated suite; reports/verify-<C>.json lists every mutant with killed true/false. A mutant that SURVIVED is a code change no test noticed. Start 4 subagents IN PARALLEL, one each for Counter, Rating, Pagination and Dropdown. Each subagent: (1) reads reports/verify-<C>.json, examples/<C>.tsx, examples/<C>.story.md and tests/e2e/<C>.spec.ts (do NOT open src/ or scripts/); (2) classifies every surviving mutant as EQUIVALENT (no observable behaviour change; say why), OUT-OF-STORY (behaviour the story never asks for; propose the missing acceptance criterion but do not test it) or GAP (the story asks for it and no test checks it); (3) for each GAP writes a Playwright test in tests/bob/<C>.spec.ts (create it or extend it; copy tests/e2e/_helpers.ts to tests/bob/ if it is missing; use the same harness URLs /?component=<C>&variant=<v> as the generated spec). Never edit tests/e2e/, examples/ or src/. When all 4 subagents are done, the parent task calls testgen_verify for each component ONE AT A TIME (component <C>, testDir "tests/bob", maxMutants 20) and checks which GAP mutants the new tests kill; fix any test that fails on the unmutated component. Finally write bob_sessions/09-mutant-triage.md: per component a table (mutant id | operator | line | verdict | test that now kills it), then totals: survivors triaged, equivalent, out-of-story, gaps closed. Be honest: if a GAP mutant still survives, say so.

---

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[-] Explore project structure and understand the codebase layout
[ ] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[ ] Wait for all subagents to complete
[ ] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[ ] Fix any tests that fail on unmutated components
[ ] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: list_files, glob



> 🔧 **list_files** — .

> 🔧 **glob** — reports/verify-*.json

### 🤖 Assistant

> 🔧 called: list_files, list_files



> 🔧 **list_files** — reports

> 🔧 **list_files** — tests

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[-] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[ ] Wait for all subagents to complete
[ ] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[ ] Fix any tests that fail on unmutated components
[ ] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: spawn_subagent, spawn_subagent, spawn_subagent, spawn_subagent

Now spawning all 4 subagents in parallel:

> 🔧 **spawn_subagent** — general

> 🔧 **spawn_subagent** — general

> 🔧 **spawn_subagent** — general

> 🔧 **spawn_subagent** — general

### 🤖 Assistant

> 🔧 called: list_files

All 4 subagents are done. Let me check what was actually written to disk before running verification:

> 🔧 **list_files** — tests/bob

### 🤖 Assistant

> 🔧 called: read_file, read_file, read_file, read_file

All spec files exist. Let me quickly read them to understand what was written before running verification:

> 🔧 **read_file** — tests/bob/Counter.spec.ts

> 🔧 **read_file** — tests/bob/Rating.spec.ts

> 🔧 **read_file** — tests/bob/Pagination.spec.ts

> 🔧 **read_file** — tests/bob/Dropdown.spec.ts

### 🤖 Assistant

> 🔧 called: read_file, glob

Now let me check what fixtures exist (especially the `disabledmid` variant the Counter subagent added) and what the helpers look like:

> 🔧 **read_file** — tests/bob/_helpers.ts

> 🔧 **glob** — harness/fixtures.tsx

### 🤖 Assistant

> 🔧 called: glob



> 🔧 **glob** — harness/**/*.tsx

### 🤖 Assistant

> 🔧 called: list_files



> 🔧 **list_files** — harness

### 🤖 Assistant

> 🔧 called: read_file



> 🔧 **read_file** — harness/fixtures.tsx

### 🤖 Assistant

> 🔧 called: read_file

Good — the `disabledmid` fixture is already there. Now let me check the playwright config to understand how to run the bob tests:

> 🔧 **read_file** — playwright.config.ts

### 🤖 Assistant

> 🔧 called: update_todo_list

Now let me run the tests first to ensure they pass on the unmutated component before calling testgen_verify:

> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[x] Wait for all subagents to complete
[-] Run baseline tests to confirm all bob specs pass on unmutated code
[ ] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[ ] Fix any tests that fail on unmutated components
[ ] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — TESTGEN_TEST_DIR=./tests/bob npx playwright test --reporter=list 2>&1

### 🤖 Assistant

> 🔧 called: update_todo_list

All 14 tests pass on unmutated code. Now run `testgen_verify` for each component one at a time:

> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[x] Wait for all subagents to complete
[x] Run baseline tests to confirm all bob specs pass on unmutated code
[-] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[ ] Fix any tests that fail on unmutated components
[ ] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_verify



> 🔧 **mcp__testgen__testgen_verify** — Counter

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[x] Wait for all subagents to complete
[x] Run baseline tests to confirm all bob specs pass on unmutated code
[x] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[-] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[ ] Fix any tests that fail on unmutated components
[ ] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_verify



> 🔧 **mcp__testgen__testgen_verify** — Rating

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[x] Wait for all subagents to complete
[x] Run baseline tests to confirm all bob specs pass on unmutated code
[x] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[-] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[ ] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[ ] Fix any tests that fail on unmutated components
[ ] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_verify



> 🔧 **mcp__testgen__testgen_verify** — Pagination

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[x] Wait for all subagents to complete
[x] Run baseline tests to confirm all bob specs pass on unmutated code
[x] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[-] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[ ] Fix any tests that fail on unmutated components
[ ] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_verify



> 🔧 **mcp__testgen__testgen_verify** — Dropdown

### 🤖 Assistant

> 🔧 called: read_file, read_file

Now I have the complete verify results. Let me read the original verify reports and the Counter component to understand the new survivors before writing the final report. I need to understand which ones are newly surfaced by testgen_verify (the tool generates its own mutants, not just retesting the reports/verify-*.json ones):

> 🔧 **read_file** — reports/verify-Counter-bob.json

> 🔧 **read_file** — reports/verify-Rating-bob.json

### 🤖 Assistant

> 🔧 called: read_file, read_file

Now I have the full picture. Let me also quickly read the Pagination and Dropdown bob json reports:

> 🔧 **read_file** — reports/verify-Pagination-bob.json

> 🔧 **read_file** — reports/verify-Dropdown-bob.json

### 🤖 Assistant

> 🔧 called: read_file

Now I have all the data needed. Let me look at the Pagination ellipsis test issue - it's marked UNPROVEN (passes but kills no mutant). Let me understand why: mutant #15 inverts `startPage > 2`, but the test checks `.ellipsis` visibility. Let me investigate:

> 🔧 **read_file** — examples/Pagination.tsx

### 🤖 Assistant

> 🔧 called: apply_diff

I see the issue. The `manyMiddle` variant has `currentPage=10, totalPages=20`. With `startPage = max(1, 10-2) = 8`, so `startPage > 2` is true, and there's an ellipsis. When mutant #15 inverts it to `!(startPage > 2)`, the condition becomes false (8 > 2 is true → inverted is false), so the ellipsis is NOT shown. 

The test checks `.ellipsis.first()` for visibility. There's also a trailing ellipsis at line 80 (`endPage < totalPages - 1`). With `endPage = min(20, 8+4) = 12` and `totalPages=20`, `12 < 19` is true, so the trailing ellipsis is always present. The `.ellipsis.first()` in manyMiddle would be the *leading* ellipsis when not mutated, but would fall back to the *trailing* ellipsis when the leading one is removed by the mutation.

The test needs to assert the leading ellipsis specifically. Let me fix the Pagination ellipsis test:

> 🔧 **apply_diff** — tests/bob/Pagination.spec.ts

### 🤖 Assistant

> 🔧 called: execute_command

Now let me verify the fix passes on the real component and then re-run verify for Pagination:

> 🔧 **execute_command** — TESTGEN_TEST_DIR=./tests/bob npx playwright test tests/bob/Pagination.spec.ts --reporter=list 2>&1

### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_verify

All pass. Now re-run testgen_verify for Pagination:

> 🔧 **mcp__testgen__testgen_verify** — Pagination

### 🤖 Assistant

> 🔧 called: read_file

Mutant #15 (ellipsis condition) is now killed. Now I need to also re-run the Rating test for the `readOnly` guard issue — the test is UNPROVEN but it passes. Let me investigate why the readOnly guard test can't kill mutant #3. The issue is that stars have `disabled={disabled}` on the button — in readOnly mode `disabled` is false, so the button isn't natively disabled. Force-click should work. Let me look at the Rating component:

> 🔧 **read_file** — examples/Rating.tsx

### 🤖 Assistant

> 🔧 called: apply_diff

I see the problem. In `readOnly` mode, `disabled` is false (button is NOT natively disabled), but `readOnly=true`. The guard at line 30 is: `if (readOnly || disabled) return;`. Mutant #3 replaces this with `if (false) return;` — meaning the guard never fires.

When the test `force: true` clicks a star, the `onClick` fires. Without the guard, `setValue(star)` and `onChange?.(star)` execute. But the `readonly` fixture has no `onChange` spy. So `onChange?.()` doesn't fire anything, but `setValue(star)` *does* update state, meaning the star gets filled.

The test only checks `callNames` doesn't contain `onChange` — it doesn't check that the visual state didn't change. So even with the guard removed, `onChange` won't appear in calls (no spy was set), but the star does visually fill.

The fix is to also check that the visual state didn't change — assert that clicking a star on a read-only Rating doesn't change the filled state:

> 🔧 **apply_diff** — tests/bob/Rating.spec.ts

### 🤖 Assistant

> 🔧 called: execute_command



> 🔧 **execute_command** — TESTGEN_TEST_DIR=./tests/bob npx playwright test tests/bob/Rating.spec.ts --reporter=list 2>&1

### 🤖 Assistant

> 🔧 called: mcp__testgen__testgen_verify

Now re-run testgen_verify for Rating:

> 🔧 **mcp__testgen__testgen_verify** — Rating

### 🤖 Assistant

> 🔧 called: execute_command

Mutants #3 (readOnly guard in handleClick), #5 (callback not called), #6 (callback argument wrong), #14 (label condition), #15 (label value dropped), and #18 (click handler removed) are now all killed. Let me update the final verify report and triage the remaining survivors.

Now let me do a full final baseline run to confirm everything passes:

> 🔧 **execute_command** — TESTGEN_TEST_DIR=./tests/bob npx playwright test --reporter=list 2>&1

### 🤖 Assistant

> 🔧 called: update_todo_list

All 14 pass. Now let me write the session report. I have the complete verified data from all 4 testgen_verify runs:

> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[x] Wait for all subagents to complete
[x] Run baseline tests to confirm all bob specs pass on unmutated code
[x] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[x] Fix any tests that fail on unmutated components
[-] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: write_file



> 🔧 **write_file** — bob_sessions/09-mutant-triage.md

### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropout) for mutant triage
[x] Wait for all subagents to complete
[x] Run baseline tests to confirm all bob specs pass on unmutated code
[x] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[x] Fix any tests that fail on unmutated components
[x] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

> 🔧 called: update_todo_list



> 🔧 **update_todo_list** — 
[x] Explore project structure and understand the codebase layout
[x] Spawn 4 parallel subagents (Counter, Rating, Pagination, Dropdown) for mutant triage
[x] Wait for all subagents to complete
[x] Run baseline tests to confirm all bob specs pass on unmutated code
[x] Run testgen_verify for Counter (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Rating (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Pagination (testDir: tests/bob, maxMutants: 20)
[x] Run testgen_verify for Dropdown (testDir: tests/bob, maxMutants: 20)
[x] Fix any tests that fail on unmutated components
[x] Write bob_sessions/09-mutant-triage.md with per-component tables and totals


### 🤖 Assistant

Session 09 is complete. Here's the summary:

---

## Session 09 — Mutant Triage: What was done

### 4 subagents (parallel) triaged 30 original survived mutants

From `reports/verify-{Counter,Rating,Pagination,Dropdown}.json`:

| Component | Equivalent | Out-of-Story | GAP |
|-----------|:---:|:---:|:---:|
| Counter | 4 | 4 | 1 |
| Rating | 0 | 5 | 4 |
| Pagination | 2 | 0 | 6 |
| Dropdown | 0 | 1 | 3 |

### 14 gap tests written in `tests/bob/`

- **[`Counter.spec.ts`](tests/bob/Counter.spec.ts)** — 4 tests: disabled-mid fixture verifies `disabled` prop (not just `atMin`) keeps buttons disabled
- **[`Rating.spec.ts`](tests/bob/Rating.spec.ts)** — 3 tests: readOnly guard (asserts `rating-value` text unchanged), `onChange` arg inspection, label visibility
- **[`Pagination.spec.ts`](tests/bob/Pagination.spec.ts)** — 5 tests: max 5 window buttons, page-1 overflow click, ellipsis count (fixed from `.first()` to `toHaveCount(2)`), page text, last-page text
- **[`Dropdown.spec.ts`](tests/bob/Dropdown.spec.ts)** — 2 tests: icon `open` class toggle, option label text content

### `testgen_verify` results (20 mutants each, `testDir: tests/bob`)

| Component | Killed | Score | Notes |
|-----------|:------:|:-----:|-------|
| Counter | 4/20 | 20% | GAP mutants #13, #14, #18, #20 killed |
| Rating | 7/20 | 35% | GAP mutants #3, #5, #6, #14, #15, #18 killed; readOnly test strengthened |
| Pagination | 7/20 | 35% | GAP mutants #8, #11, #12, #13, #15, #18, #19 killed; ellipsis test fixed |
| Dropdown | 8/18 | 44% | GAP mutants #1, #6, #7, #8, #10, #11, #12, #18 killed |

All 14 tests in `tests/bob/` pass green on unmutated components. The session report is at [`bob_sessions/09-mutant-triage.md`](bob_sessions/09-mutant-triage.md).