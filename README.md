# TestGenAI

**AI-written tests can lie. TestGenAI makes every test prove itself.**

🎬 **Demo video (2:49):** [docs/demo.mp4](docs/demo.mp4) · Built for the IBM Bob Hackathon 2026 · Repo: https://github.com/pranuthi777/testgen-ai

A green test suite is not the same as a useful one. Our first version generated 63 passing Playwright tests that caught only **3 of 28** planted bugs. TestGenAI now turns a React component plus a plain-English user story into Playwright tests, and it refuses to trust any test, its own included, until that test has caught a real bug.

| Layer | What it does | Who does it |
|---|---|---|
| **1. Generate** | Reads the component's JSX and the story's acceptance criteria. Each criterion becomes a named-rule assertion, or an honest `test.fixme()` when no rule can prove it. | TestGenAI (static analysis + 57 named rules, no LLM, deterministic) |
| **2. Audit** | Reviews the tests against the story, flags tests that assert the wrong thing, triages every surviving mutant with parallel subagents, and writes the tests that were missing. | **IBM Bob**, via our MCP server, 🧪 Test Engineer mode and parallel subagents |
| **3. Prove** | `testgen verify` mutates the component automatically (callbacks not called, conditions inverted, guards removed, off-by-one…) and re-runs the suite. A test that never fails is **unproven**. A test whose title names a behaviour that a surviving mutant removed is a **🚩 suspect**. | TestGenAI |

---

## What we measured

Every number below comes from a committed report in `reports/` or from a committed test file. Nothing is estimated.

### 1. Green is not the same as useful

| Suite | Tests passing | Planted bugs caught |
|---|---|---|
| v1 generator (`tests/e2e-baseline/`) | 63 | **3 / 28** |
| Current generator, the same 28 bugs | 201 | **27 / 28** |
| Current generator, all 47 bugs (17 components) | 201 | **41 / 47** |
| + Bob's tests (`tests/bob/`) | 201 + 83 | **46 / 47** |

Planted bugs are hand-written in `scripts/mutation-check.ts` (`npm run mutation`).

### 2. Blind rounds: the generator on components it has never seen

For each round, we froze the rules (git tags `heldout-freeze` … `heldout-freeze-5` for rounds 2–6; round 1 ran before any rule change). Bob then wrote a new component and story, instructed **not to open `src/` or `tests/`** (rounds 3–6 ran in the Test Engineer mode, which can only edit components, stories and fixtures), and we committed the generated spec unedited before making any fix. Afterwards we fixed each fault *generically* and checked that every other spec regenerates byte-identical.

| Round | Component (written by Bob) | Correct | Pending (honest `fixme`) | Flawed | After generic fixes |
|---|---|---|---|---|---|
| R1 | Toggle | 3 / 10 | 7 | 0 | 10 / 10 |
| R2 | Rating | 4 / 12 | 7 | 1 | 10 / 12 |
| R3 | Alert | 1 / 11 | 7 | 3 | 11 / 11 |
| R4 | Counter | 0 / 10 | 6 | 4 | 10 / 10, and one test found a **real bug** (§5) |
| R5 | CharTextarea | 0 / 12 | 8 | 4 | 11 / 12 |
| R6 | SearchBox | 1 / 12 | 6 | 5, all **failing** (none green) | 11 / 12 |

These are not flattering numbers, and that is the point. On unseen code, a rule-based generator (like an LLM) will sometimes write tests that check the wrong thing. **All 17 flawed tests were flagged by Bob's audit.** That result is why layers 2 and 3 exist.

Round 6 taught us something about our own tooling too: Bob's MCP server had been running since before the freeze and served older rules. Regenerated with the frozen tag, round 6 is 2 correct / 6 pending / 4 flawed; `reports/heldout.json` records both. The server now reloads the rules on every call and prints the commit they come from.

### 3. The lie detector

Here is round 4's unedited Counter suite run through `testgen verify`:

```
$ TESTGEN_MAX_MUTANTS=24 npx ts-node src/cli.ts verify Counter tests/r4
   3/24 mutants killed
   🚩 2 passing test(s) claim something a surviving mutant deleted:
      - "The increment button is disabled when the value reaches the maximum" says "maximum", but still passes with `max` removed (mutant #8, guard removed, line 41)
      - "The decrement button is disabled when the value reaches the minimum" says "minimum", but still passes with `min` removed (mutant #6, guard removed, line 36)
```

Those are exactly the two tests that lied: both were green, and neither checked what its title claimed (they load the fully *disabled* counter, so the button is disabled for the wrong reason). No human had to read them.

#### Every generated suite, proven, then completed by Bob

`testgen verify` on all 17 generated suites (up to 20 auto-derived mutants each, 13 mutation operators). Then, in sessions 09–11, **IBM Bob ran parallel subagents** (4, 5 and 6 at a time) that read each report, classified every surviving mutant as *equivalent*, *out-of-story* or a real *gap*, and wrote tests for the gaps in `tests/bob/`; `testgen_verify` re-checked each one through MCP. Same mutants, a mutant counts as killed if either suite kills it:

| Component | Generated suite | + Bob's tests | Unproven tests | 🚩 Suspects |
|---|---|---|---|---|
| Accordion | 6 / 9 | **9 / 9** | 3 | 0 |
| Alert | 9 / 9 | – | 1 | 0 |
| Button | 5 / 5 | – | 0 | 0 |
| CharTextarea | 13 / 20 | **14 / 20** | 1 | 1 |
| Counter | 11 / 20 | **12 / 20** | 1 | 1 |
| DataTable | 17 / 20 | **20 / 20** | 2 | 1 |
| Dropdown | 14 / 18 | **17 / 18** | 2 | 1 |
| FileUpload | 16 / 20 | **20 / 20** | 2 | 0 |
| LoginForm | 15 / 16 | **16 / 16** | 1 | 0 |
| Modal | 13 / 13 | – | 2 | 0 |
| Pagination | 12 / 20 | **18 / 20** | 5 | 0 |
| Rating | 11 / 20 | **15 / 20** | 2 | 1 |
| SearchBox | 19 / 20 | **20 / 20** | 2 | 0 |
| Stepper | 14 / 20 | **18 / 20** | 5 | 0 |
| Tabs | 8 / 10 | **10 / 10** | 8 | 1 |
| Toggle | 6 / 8 | **7 / 8** | 0 | 0 |
| Tooltip | 9 / 11 | **11 / 11** | 0 | 0 |
| **All 17** | **198 / 259** (76%) | **234 / 259** (90%) | 37 | 6 |

Of the 25 mutants that still survive, 13 change only CSS classes that no acceptance criterion mentions, and 8 remove guards that other code already enforces (for example the Counter's bounds, now guarded three times after Bob's clamp fix). 4 remain open: two off-by-one comparisons in Stepper, a Pagination prop default and a Dropdown state reset. For each out-of-story behaviour Bob wrote the acceptance criterion it would add (`bob_sessions/11-mutant-triage-remaining.md`), so the triage doubles as a review of the stories themselves.

#### Who checks the lie detector? Bob does.

In session 10 a separate Bob subagent independently audited every suspect the detector had raised (`bob_sessions/10-triage-and-lie-detector-audit.md`):

| Verdict | Count | |
|---|---|---|
| **Real**: the test does not check what its title claims | 3 | both round-4 boundary tests, and a Dropdown filter test that is tautological: with the option labels removed it searches for `""` and still passes |
| **False alarm**: the title word matched, the mutant changed something else | 6 | e.g. "aria-**label**" vs a visible `{label}` span |
| **Redundant**: the mutant cannot change behaviour | 1 | Counter's triple-guarded bounds |

Two of the false alarms came from a changed prop *default* that the test's fixture overrides anyway; Bob pointed this out and the detector now ignores such mutants. Every real finding is still flagged. We publish the false alarms because a lie detector you can't audit is just another thing to trust.

### 4. Bob fills the gaps

TestGenAI left 4 of Pagination's layout criteria as `test.fixme()`. We planted 4 layout bugs **before** asking Bob to write tests for them (`bob_sessions/06`).

| Suite | Layout bugs caught | All Pagination bugs |
|---|---|---|
| Generated only | 1 / 4 | 3 / 6 |
| Bob's tests only | **4 / 4** | 4 / 6 |
| Together | **4 / 4** | **6 / 6** |

### 5. A real bug, found by a generated test and fixed by Bob

After round 4 we added numeric-state rules (counters, quantity pickers). `numeric-clamp` does boundary-value analysis on its own: it picks the fixture whose step (3) does not divide the range (0–10). On the Counter Bob had written blind, that test failed:

```
Error: expect(received).toBeLessThanOrEqual(expected)
Expected: <= 10
Received:    12
```

The counter went 9 → 12 past its maximum. In `bob_sessions/07`, Bob confirmed the failure, changed only `examples/Counter.tsx` (clamping the next value to `[min, max]`), and re-ran the spec: 10/10 pass.

---

## Built with IBM Bob

Bob is part of the build loop, not a single prompt: it wrote the blind-round components, audited the generator, fixed a real bug, triaged every surviving mutant with parallel subagents, and audited our own lie detector. Every session is exported in [`bob_sessions/`](bob_sessions/) with its consumption screenshot.

| # | Session | What Bob did | Bobcoins |
|---|---|---|---|
| 01 | Toggle (blind R1) | Wrote an unseen component + story; audited the output | 1.53 |
| 02 | Rating (blind R2) | Same | 0.918 |
| 03 | Alert (blind R3) | Same, and found 3 flawed tests | 0.477 |
| 04 | Counter (blind R4) | Same, and found 4 flawed tests | 1.34 |
| 05 | CharTextarea (blind R5) | Same, and found 4 flawed tests | 0.504 |
| 06 | Pagination gap tests | Wrote tests for the 4 pending criteria; they caught 4/4 | 0.650 |
| 07 | Counter bug fix | A generated test caught a real bug in round 4's Counter (9 → 12 past max 10); Bob fixed the component | 0.198 |
| 08 | SearchBox (blind R6) | Wrote an unseen component + story, generated and ran the spec via MCP, audited it: found all 5 flawed tests | 0.495 |
| 09 | Mutant triage ×4, **parallel subagents** | 4 subagents (Counter, Rating, Pagination, Dropdown) classified every surviving mutant and wrote gap tests; the parent verified each via MCP and tightened its own weak test | 6.11 |
| 10 | Triage ×4 + **lie-detector audit**, 5 parallel subagents | DataTable, FileUpload, Stepper, Tooltip; a 5th subagent audited all 10 suspects: 3 real, 6 false alarms, 1 redundant, and exposed a detector blind spot we then fixed | 8.53 |
| 11 | Triage ×6, **6 parallel subagents** | Tabs, SearchBox, CharTextarea, Accordion, LoginForm, Toggle; 55 tests, all green, every gap mutant killed | 15.70 |
| | **Total** | 11 sessions · 83 Bob-written tests · mutants killed 76% → 90% | **≈ 36.5 of 40** |

The Bob integration is in `.bob/`:

- **`.bob/mcp.json`** registers `src/mcp-server.ts`, so Bob can call `testgen_analyze`, `testgen_generate`, `testgen_run` and `testgen_verify` (the lie detector) directly. The long-running tools stream progress notifications and have hard caps, so they never hang Bob, and the server reloads the rules on every call.
- **`.bob/custom_modes.yaml`** defines 🧪 **Test Engineer** mode. It can only edit `examples/*.tsx`, `examples/*.story.md` and `harness/fixtures.tsx`, so during blind rounds 3–6 Bob could not quietly edit the generator or its tests.
- **`.bob/skills/testgen`** is a skill that teaches Bob the generate → audit → verify workflow.

---

## How it works

```
Component.tsx ─┐                     ┌─> named-rule assertion   (proved by a rule)
               ├─> JSX analysis ─────┤
Story.md ──────┘   + rule engine     └─> test.fixme('…')        (honest: "I can't prove this")
                        │
                        ▼
               Playwright spec  ──>  harness/ (Vite, ?component=X&variant=Y, fixtures,
                                              callbacks recorded on window.__calls)
                        │
                        ▼
               testgen verify  ──>  auto mutants ──> score, unproven tests, 🚩 suspects
```

Rules refuse rather than guess. `polarityOk` rejects an assertion whose direction contradicts the criterion ("does *not* call…"). `preconditionNamesVariant` refuses criteria whose precondition the harness can't set up. `enabledInVariant` refuses to click an element that the variant renders disabled.

## Quick start

```bash
git clone https://github.com/pranuthi777/testgen-ai.git && cd testgen-ai
npm install
npx playwright install chromium
npm run testgen -- examples/Toggle.tsx examples/Toggle.story.md   # → tests/e2e/Toggle.spec.ts
npx playwright test tests/e2e/Toggle.spec.ts
npx ts-node src/cli.ts verify Toggle                                # prove the tests
npx ts-node src/cli.ts report reports/index.html                    # HTML dashboard
```

## Reproduce every number

```bash
npm run testgen:all            # regenerate all specs (byte-identical to the committed ones)
npx playwright test            # 201 passed, 23 skipped (the honest test.fixme() criteria), 0 failed
npm run mutation               # planted bugs → reports/mutation-generated.json
TESTGEN_MAX_MUTANTS=24 npx ts-node src/cli.ts verify Counter tests/r4   # the lie detector example
TESTGEN_MAX_MUTANTS=20 npx ts-node src/cli.ts verify <Component>     # any suite; writes reports/verify-<Component>.json
npx ts-node --transpile-only scripts/mcp-smoke.ts Counter             # every MCP tool, as Bob calls them
```

## Limitations (honest)

- The generator is rule-based. On unseen components, most criteria come out as `fixme` (see the blind rounds). This is by design, but it means Bob, or a human, has to fill the gaps.
- `verify` mutants are generic source edits. A surviving mutant can be *equivalent* (the behaviour doesn't actually change), so a low score is a prompt to look, not a verdict.
- The suspect matcher compares title words to the identifiers a mutant removed. It catches tests that name a behaviour they don't check. It cannot catch a test with a vague title.
- React function components with inline JSX only; no class components or CSS-in-JS analysis.

## Project layout

```
src/            generator, rule engine, verify (auto-mutate.ts), MCP server, HTML report
harness/        Vite app that mounts any example component with fixtures
examples/       17 components + stories (Toggle, Rating, Alert, Counter, CharTextarea, SearchBox written blind by Bob)
tests/e2e/      generated specs      tests/bob/  Bob's gap tests      tests/r4/, tests/r6/  blind rounds, unedited
scripts/        planted-bug mutation check, MCP smoke test
reports/        every measured number
bob_sessions/   exported IBM Bob sessions + consumption screenshots
.bob/           MCP config, Test Engineer mode, testgen skill
.github/        CI: regenerate (must be byte-identical), run, verify
```

## License

MIT
