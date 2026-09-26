# TestGenAI

**AI-written tests can lie. TestGenAI makes every test prove itself.**

A green test suite is not the same as a useful one. Our first version generated 63 passing Playwright tests that caught only **3 of 28** planted bugs. TestGenAI now turns a React component plus a plain-English user story into Playwright tests, and it refuses to trust any test, its own included, until that test has caught a real bug.

| Layer | What it does | Who does it |
|---|---|---|
| **1. Generate** | Reads the component's JSX and the story's acceptance criteria. Each criterion becomes a named-rule assertion, or an honest `test.fixme()` when no rule can prove it. | TestGenAI (static analysis + 45 named rules, no LLM, deterministic) |
| **2. Audit** | Reviews the tests against the story, flags tests that assert the wrong thing, and writes tests for the criteria TestGenAI left pending. | **IBM Bob**, via our MCP server + 🧪 Test Engineer mode |
| **3. Prove** | `testgen verify` mutates the component automatically (callbacks not called, conditions inverted, guards removed, off-by-one…) and re-runs the suite. A test that never fails is **unproven**. A test whose title names a behaviour that a surviving mutant removed is a **🚩 suspect**. | TestGenAI |

---

## What we measured

Every number below comes from a committed report in `reports/` or from a committed test file. Nothing is estimated.

### 1. Green is not the same as useful

| Suite | Tests passing | Planted bugs caught |
|---|---|---|
| v1 generator (`tests/e2e-baseline/`) | 63 | **3 / 28** |
| Current generator, dev components | 138 | **27 / 28** |
| Current generator, all components | 170 | **41 / 47** |
| + Bob's gap tests (`tests/bob/`) | 174 | **44 / 47** |

Planted bugs are hand-written in `scripts/mutation-check.ts` (`npm run mutation`).

### 2. Blind rounds: the generator on components it has never seen

For each round, we froze the rules (git tags `heldout-freeze` … `heldout-freeze-4` for rounds 2–5; round 1 ran before any rule change). Bob then wrote a new component and story, instructed **not to open `src/` or `tests/`** (rounds 3–5 ran in the Test Engineer mode, which can only edit components, stories and fixtures), and we committed the generated spec unedited before making any fix.

| Round | Component (written by Bob) | Correct | Pending (honest `fixme`) | Flawed |
|---|---|---|---|---|
| R1 | Toggle | 3 / 10 | 7 | 0 |
| R2 | Rating | 4 / 12 | 7 | 1 |
| R3 | Alert | 1 / 11 | 7 | 3 |
| R4 | Counter | 0 / 10 | 6 | 4 |
| R5 | CharTextarea | 0 / 12 | 8 | 4 |

These are not flattering numbers, and that is the point. On unseen code, a rule-based generator (like an LLM) will sometimes write tests that pass but check the wrong thing. **All 12 flawed tests were flagged by Bob's audit.** That result is why layers 2 and 3 exist.

### 3. The lie detector

Here is round 4's unedited Counter suite run through `testgen verify`:

```
$ npx ts-node src/cli.ts verify Counter tests/r4
mutation score: 3/24
🚩 "The increment button is disabled when the count reaches the maximum"
     passes, yet the mutant that removed `max` survived
🚩 "The decrement button is disabled when the count reaches the minimum"
     passes, yet the mutant that removed `min` survived
```

Those are exactly the two tests that lied: both were green, and neither checked what its title claimed.

{{VERIFY_SECTION}}

### 4. Bob fills the gaps

TestGenAI left 4 of Pagination's layout criteria as `test.fixme()`. We planted 4 layout bugs **before** asking Bob to write tests for them (`bob_sessions/06`).

| Suite | Layout bugs caught | All Pagination bugs |
|---|---|---|
| Generated only | 1 / 4 | 3 / 6 |
| Bob's tests only | **4 / 4** | 4 / 6 |
| Together | **4 / 4** | **6 / 6** |

---

## Built with IBM Bob

Bob is part of the build loop, not a single prompt. Every session is exported in [`bob_sessions/`](bob_sessions/) with its consumption screenshot.

| # | Session | What Bob did | Bobcoins |
|---|---|---|---|
| 01 | Toggle (blind R1) | Wrote an unseen component + story; audited the output | 1.53 |
| 02 | Rating (blind R2) | Same | 0.918 |
| 03 | Alert (blind R3) | Same, and found 3 flawed tests | 0.477 |
| 04 | Counter (blind R4) | Same, and found 4 flawed tests | 1.34 |
| 05 | CharTextarea (blind R5) | Same, and found 4 flawed tests | 0.504 |
| 06 | Pagination gap tests | Wrote tests for the 4 pending criteria; they caught 4/4 | 0.650 |
| 07 | Counter bug fix | A generated test caught a real bug in round 4's Counter (9 → 12 past max 10); Bob fixed the component | 0.198 |
| | **Total** | | **≈ 5.6 of 40** |

The Bob integration is in `.bob/`:

- **`.bob/mcp.json`** registers `src/mcp-server.ts`, so Bob can call `testgen_analyze`, `testgen_generate` and `testgen_run` directly. `testgen_run` streams progress notifications and has hard caps, so it never hangs Bob.
- **`.bob/custom_modes.yaml`** defines 🧪 **Test Engineer** mode. It can only edit `examples/*.tsx`, `examples/*.story.md` and `harness/fixtures.tsx`, so during blind rounds 3–5 Bob could not quietly edit the generator or its tests.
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
npm install
npm run testgen -- examples/Toggle.tsx examples/Toggle.story.md   # → tests/e2e/Toggle.spec.ts
npx playwright test tests/e2e/Toggle.spec.ts
npx ts-node src/cli.ts verify Toggle                                # prove the tests
npx ts-node src/cli.ts report reports/index.html                    # HTML dashboard
```

## Reproduce every number

```bash
npm run testgen:all            # regenerate all specs (byte-identical to the committed ones)
npx playwright test            # {{SUITE_COUNTS}}
npm run mutation               # planted bugs → reports/mutation-generated.json
TESTGEN_MAX_MUTANTS=20 npx ts-node src/cli.ts verify Counter tests/r4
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
examples/       16 components + stories (Toggle, Rating, Alert, Counter, CharTextarea written by Bob)
tests/e2e/      generated specs      tests/bob/  Bob's gap tests      tests/r4/  round-4 unedited
scripts/        planted-bug mutation check, MCP smoke test
reports/        every measured number
bob_sessions/   exported IBM Bob sessions + consumption screenshots
.bob/           MCP config, Test Engineer mode, testgen skill
```

## License

MIT
