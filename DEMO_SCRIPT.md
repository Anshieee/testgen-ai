# TestGenAI: Demo Video Script (~3 min)

Every command below is real and runs in this repo, and every number on screen is one the tool prints.
**Before recording:** run `npx vite` in one terminal (warm harness), and open `reports/index.html` in a browser tab (`npx ts-node src/cli.ts report`).

---

## 0:00–0:25 · Hook: a green test that lies

**Show** `tests/r4/Counter.spec.ts` and highlight this test:

```ts
test('The increment button is disabled when the value reaches the maximum', …
  await page.goto('/?component=Counter&variant=disabled');
  await expect(increment).toBeDisabled();
```

**Say:**
"This test was written by an AI test generator, ours, and it passes. Read it again: it loads a counter that is *entirely* disabled. It never goes near the maximum. Tests like this are why a green suite can mean nothing. TestGenAI's job is to make every test prove itself."

---

## 0:25–0:55 · Prove it: the lie detector

**Run:**
```bash
TESTGEN_MAX_MUTANTS=24 npx ts-node src/cli.ts verify Counter tests/r4
```

**Point at the output:**
- `3/24 mutants killed`: we broke the component 24 ways, and this suite noticed 3.
- `🚩 "…reaches the maximum" … still passes with max removed`
- `🚩 "…reaches the minimum" … still passes with min removed`

**Say:**
"`verify` mutates the component automatically: it drops callbacks, inverts conditions, removes guards. Then it re-runs the tests. This test's title says *maximum*, and it still passed when we deleted `max` from the code. It gets flagged, and so do exactly the two lying tests in this suite. No human had to read them."

---

## 0:55–1:35 · Generate: story in, Playwright out

**Show** `examples/Counter.story.md` (10 plain-English acceptance criteria), then run:
```bash
npx ts-node src/cli.ts generate examples/Counter.tsx examples/Counter.story.md
npx playwright test tests/e2e/Counter.spec.ts
```

**Open** `tests/e2e/Counter.spec.ts` and point out:
- the header: `10 of 10 criteria asserted`
- `// derived by rule: numeric-boundary`: every test names the rule that produced it. This one clicks increment until the button disables, then checks the value is exactly the max.
- `numeric-clamp` picks the fixture where the step (3) doesn't divide the range (0–10). That's boundary-value analysis, done automatically.

**Say (when one test fails):**
"And one test fails. The counter goes 9 → 12 with a maximum of 10. That's a real bug in a component IBM Bob wrote blind, and the generated test caught it."

> If the bug has been fixed by the time you record (see `bob_sessions/07`), show the failing run from the session export instead, then the green run.

---

## 1:35–2:15 · IBM Bob: the auditor and the gap-filler

**Show** `bob_sessions/` and the consumption screenshots, then the report page's **Held-out rounds** table.

**Say:**
"We tested the generator honestly. In five blind rounds, Bob wrote a new component without seeing our code, with our rules frozen. On unseen code, generated tests go wrong: twelve tests passed while checking the wrong thing. Bob, working through our MCP server in a locked-down Test Engineer mode, flagged all twelve."

**Show** the report's **IBM Bob fills the gaps** table.

**Say:**
"When the generator can't prove a criterion, it says so with `test.fixme()`. That list becomes Bob's to-do list. We planted four Pagination layout bugs before Bob started. Generated tests caught one, and Bob's tests caught all four."

---

## 2:15–2:45 · The numbers

**Show** the report page's top tiles and the **Green is not the same as useful** table.

**Say:**
"Our first version wrote 63 green tests that caught 3 of 28 planted bugs. Today the same components catch 27 of 28, and every suite is also run through `verify`, so the tests that prove nothing are listed by name instead of hiding in a green checkmark."

---

## 2:45–3:00 · Close

**Say:**
"TestGenAI: generate tests from user stories, audit them with IBM Bob, and don't trust any of them until they've caught a bug. Everything you saw is in the repo, including every Bob session."

---

### Recording tips
- One terminal with a large font, and the report page in a browser tab.
- Pre-run the commands once so nothing downloads on camera.
- If the mutation run feels slow on camera, cut from "Run" to the result.
