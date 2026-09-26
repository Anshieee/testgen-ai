# IBM Bob IDE task sessions

Every Bob task in this project, exported from Bob IDE as markdown, with a screenshot of the task's consumption summary next to it. The exports are unedited, apart from being checked for credentials (none found).

| # | Session | What Bob did | Result | Bobcoins |
|---|---|---|---|---|
| 01 | [Toggle](01-bob-builds-toggle-component.md) | Wrote a new component + story with the rules frozen (blind round 1) | 3 correct, 7 honest `fixme`, 0 flawed | 1.53 |
| 02 | [Rating](02-heldout-rating-component.md) | Blind round 2, then audited the generated spec | Found 1 test asserting the opposite of its criterion → generic polarity safety net | 0.918 |
| 03 | [Alert via MCP](03-heldout-alert-via-mcp.md) | Blind round 3, driving TestGenAI **through our MCP server** ([screenshot](03-bob-calls-testgen-mcp.png)) | Found 3 tests targeting an element that only renders under a prop | 0.477 |
| 04 | [Counter](04-heldout-counter.md) | Blind round 4 + audit | Found all 4 flawed tests (two of them later flagged automatically by `testgen verify`) | 1.34 |
| 05 | [CharTextarea](05-heldout-chartextarea.md) | Blind round 5 + audit | Found all 4 flawed tests (clicking a textarea instead of typing; an ignored precondition) | 0.504 |
| 06 | [Pagination gap tests](06-bob-fills-pagination-gaps.md) | Wrote tests for the 4 criteria TestGenAI left pending; 4 layout bugs were planted beforehand | Bob's tests caught 4/4 layout bugs (generated: 1/4); together 6/6 | 0.650 |
| 07 | [Bob fixes the Counter bug](07-bob-fixes-counter-bug.md) | A generated test (rule `numeric-clamp`) failed on round 4's Counter: 9 → 12 with max 10. Bob confirmed the failure, fixed `examples/Counter.tsx` only, and re-ran the spec | 2-line clamp; 10/10 tests pass | 0.198 |
| 08 | [SearchBox](08-heldout-searchbox.md) | Blind round 6 in Test Engineer mode: wrote an unseen component + story, generated and ran the spec through MCP, audited it | Found all 5 flawed tests (all failing, none green); traced each to the tool | 0.495 |
| 09 | [Mutant triage, 4 parallel subagents](09-bob-subagents-mutant-triage.md) · [Bob's report](09-mutant-triage.md) | Agent mode: 4 subagents (Counter, Rating, Pagination, Dropdown) classified every mutant `testgen verify` could not kill as EQUIVALENT / OUT-OF-STORY / GAP and wrote gap tests; the parent verified each component through MCP | Pagination 12 → 18/20, Rating 11 → 15/20, Dropdown 14 → 17/18, Counter 11 → 12/20 | 6.11 |
| 10 | [Triage + lie-detector audit, 5 parallel subagents](10-bob-subagents-lie-detector-audit.md) · [Bob's report](10-triage-and-lie-detector-audit.md) | 4 subagents triaged DataTable, FileUpload, Stepper, Tooltip; a 5th audited all 10 lie-detector suspects | DataTable 17 → 20/20, FileUpload 16 → 20/20, Stepper 14 → 18/20, Tooltip 9 → 11/11; audit: 3 real, 6 false alarms, 1 redundant | 8.53 |
| 11 | [Triage, 6 parallel subagents](11-bob-subagents-remaining-triage.md) · [Bob's report](11-mutant-triage-remaining.md) | Tabs, SearchBox, CharTextarea, Accordion, LoginForm, Toggle | Accordion 6 → 9/9, LoginForm 15 → 16/16, SearchBox 19 → 20/20, Tabs 8 → 10/10, Toggle 6 → 7/8, CharTextarea 13 → 14/20 | 15.70 |
| | | | **Total** | **≈ 36.5 of 40** |

## How the blind rounds were kept honest

1. The generator's rules were frozen before each round: at the tags `heldout-freeze` … `heldout-freeze-5` for rounds 2–6. Round 1 ran before any rule change.
2. Every task told Bob not to open `src/`, `tests/` or `harness/` and not to call TestGenAI until the story was written. Rounds 3–6 also ran in the **🧪 Test Engineer** custom mode (`.bob/custom_modes.yaml`, visible in each consumption screenshot), which can edit only `examples/*.tsx`, `examples/*.story.md` and `harness/fixtures.tsx`; each shows "2 files changed": the component and its story. Rounds 1–2 predate the mode.
3. The generated spec was committed unedited (for round 4 it is kept in `tests/r4/`) before any generator fix.
4. Numbers per round are in `reports/heldout.json` and on the report page (`npx ts-node src/cli.ts report`).

In round 6, Bob's MCP server turned out to have been started before the freeze and served older rules; `reports/heldout.json` records the round both as run and as regenerated with the frozen tag. The server now reloads the rules on every call.

Sessions 06, 07 and 09–11 used Agent mode, because Bob's job there was to write tests in `tests/bob/`, run commands, or start subagents, which Test Engineer mode deliberately forbids.

In session 11, some subagents began backing up and hand-mutating files in `examples/` to test their own tests. We stopped them mid-session ("mutation testing is done only by the testgen_verify tool"), checked that `examples/` was identical to git, and moved their stray backup files out of the repository. The mutation numbers above come only from `testgen_verify`.
