# TestGenAI

**Turn a React component and its user story into Playwright tests that catch real bugs.**

TestGenAI reads a component's source (props, state, event handlers, JSX tree, `data-testid`s) and the acceptance criteria in its `*.story.md`, then writes a Playwright spec where every criterion is either:

- a test with a **real assertion**, derived by a named rule, or
- a `test.fixme()`, visibly pending and never counted as passing.

It never writes an empty test that passes by default.

Built for the IBM Bob 2.0 Hackathon (Sept 25–27, 2026).

---

## Results (measured, reproducible)

Measured on the 11 example components in `examples/`. Every number below is produced by a command in this repo; see [Reproduce](#reproduce).

| | |
|---|---|
| Acceptance criteria in the 11 user stories | **157** |
| Turned into tests with real assertions | **138 (88%)** |
| Marked `test.fixme()` (pending, not counted) | **19** |
| Generated tests passing | **138 / 138** |
| **Planted bugs caught** (mutation check) | **27 of 28** |
| Generation time, all 11 components | **< 100 ms** (2–10 ms each, deterministic, offline) |
| Generated test code | 1,633 lines across 11 specs |

### Does it catch real bugs? The mutation check

A passing suite proves nothing if the tests would also pass on broken code. `scripts/mutation-check.ts` plants **28 realistic defects** in the example components, one at a time. Examples:

- `onDelete` receives the row *index* instead of the row *id*
- Clicking a row's checkbox also fires `onRowClick`
- `maxSize` is off by one (rejects a file of exactly `maxSize` bytes)
- The Dropdown menu stays open after an option is selected
- `onSubmit(email, password)` has its arguments swapped
- Tooltip ignores its `delay` prop

A bug counts as **caught** only if a test that passes on the correct component fails on the mutated one. The full per-bug report is in `reports/mutation-generated.json`.

**Before vs after.** Our first version generated tests from regex templates. Its specs are kept in `tests/e2e-baseline/`. Against the same 28 planted bugs:

| | Passing tests | Planted bugs caught |
|---|---|---|
| v1: template-based (`tests/e2e-baseline/`) | 63 | **3 of 28** |
| v2: grounded in the JSX analysis (`tests/e2e/`) | 138 | **27 of 28** |

v1's suite looked healthy, 63 green tests, and missed 25 of the 28 bugs. That's the problem this project exists to fix. (v1 also had 19 tests failing on the correct components, partly because the harness changed underneath it. Failing tests can't count as catches, so they're excluded for both versions.)

**The one miss:** removing the JavaScript guard that stops disabled tabs from activating. Disabled tabs are native `<button disabled>` elements, and browsers never deliver clicks to those, so this change can't be observed through the UI. The generated test does click the disabled tab and confirms nothing happens; the guard is just redundant with the `disabled` attribute.

### It found two real bugs in our own sample components

While we were building this, the generated suite failed on two components we had written by hand. Both turned out to be genuine defects, not test bugs:

1. **FileUpload:** the story says *"Clicking drop zone opens file picker"* and the UI says *"Drag files here or click to select"*, but nothing wired the click to the file input.
2. **Tabs:** every tab declared `aria-controls="panel-<id>"`, but only the active panel existed in the DOM, so inactive tabs pointed at nothing. That violates the WAI-ARIA tabs pattern.

Both are fixed in `examples/` (see git history).

---

## How it works

```
Component.tsx ──► component-parser + jsx-analysis ──┐
                  (props, state, setters, handlers,  │
                   JSX tree, conditions, testids)    ├──► assertion-synthesizer ──► Component.spec.ts
Component.story.md ─► acceptance criteria ───────────┤    (28 named rules)
harness/fixtures.tsx ─► prop variants per component ─┘
```

1. **Static analysis** (`src/component-parser.ts`, `src/jsx-analysis.ts`). Builds a model of the component: which elements exist, which state or props gate them, which events call which setters and callbacks, and what classes and attributes depend on what.
2. **Rule-based synthesis** (`src/assertion-synthesizer.ts`). Each acceptance criterion is matched against 28 rules (`disclosure`, `close-action`, `callback`, `navigation`, `file-upload`, `aria`, `bulk-action`, and so on). A rule only fires if it can ground the claim in the component's actual code. Every generated test records which rule produced it (`// derived by rule: ...`).
3. **Test harness** (`harness/`). A Vite app renders any component with named fixture variants (`?component=Modal&variant=closed`). It records every callback invocation to `window.__calls` and plays the role of a parent component for controlled props, so tests can assert that clicking the overlay really closes the modal.

Generation is deterministic: the same inputs always produce the same spec, with no network calls.

---

## Built with IBM Bob

<!-- TODO before submission: describe what you actually did in Bob IDE,
     and make sure bob_sessions/ contains the exported task session reports
     and consumption-summary screenshots. Delete this comment. -->

The exported Bob IDE task session reports and consumption summaries are in [`bob_sessions/`](./bob_sessions).

---

## Quick start

```bash
npm install
npm run build

# Generate specs for every component in examples/
npm run testgen:all

# Or one component
npx ts-node src/cli.ts generate examples/Modal.tsx examples/Modal.story.md

# Run the generated tests (starts the harness automatically)
npm test
```

### Writing a user story

```markdown
# Modal Component

## Acceptance Criteria
- Modal is hidden when isOpen prop is false
- Clicking overlay background closes modal
- Confirm button calls onConfirm callback when present
```

Add fixture variants for your component in `harness/fixtures.tsx` so tests can exercise different prop states.

---

## Reproduce

```bash
npm run testgen:all                               # 157 criteria -> 138 asserted, 19 pending
npm test                                          # 138 passed, 19 skipped (fixme)
npx ts-node scripts/summarize-results.ts          # tally from test-results/results.json
npx ts-node scripts/mutation-check.ts tests/e2e generated           # 27 of 28 -> reports/mutation-generated.json
npx ts-node scripts/mutation-check.ts tests/e2e-baseline baseline   # v1: 3 of 28 -> reports/mutation-baseline.json
```

If your Playwright version expects a different Chromium revision than the one installed, set `PLAYWRIGHT_CHROMIUM_PATH` to your Chromium binary.

---

## Limitations

- **The 19 pending criteria** are mostly visual ("icon rotates", "connector lines highlight"), numeric-layout rules ("maximum of 5 page numbers plus ellipsis"), or too vague to assert ("option click event works correctly"). They stay `test.fixme()` for a human to write, instead of getting a fake pass.
- The harness needs a fixture entry per component (a few lines of props per variant).
- Static analysis covers common React patterns (useState, props, conditional rendering, `.map` lists, event handlers). It does not cover context, reducers, or data fetching.
- Tested on the 11 components in this repo. It has not yet been evaluated on a third-party codebase.

## Project layout

```
src/
  cli.ts                   CLI: generate, batch
  component-parser.ts      props, state, handlers, testids
  jsx-analysis.ts          JSX tree: conditions, events -> setters/callbacks, classes
  assertion-synthesizer.ts 28 rules: criterion -> Playwright assertion
  spec-writer.ts           assembles the spec; unmatched criteria -> test.fixme()
  fixture-reader.ts        reads harness variants
  test-generator.ts        file I/O and user-story parsing
harness/                   Vite app that renders components with fixture props
examples/                  11 components + user stories
tests/e2e/                 generated specs (committed so you can read them)
scripts/                   mutation check, result summaries
bob_sessions/              IBM Bob IDE task session exports
```

## License

MIT
