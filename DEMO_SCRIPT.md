# TestGenAI: Demo Video Script (~3 min)

Every command below is real and runs in this repo. Every number on screen is one the tool prints.
Rehearse once: run `npm run testgen:all` and `npm test` beforehand so the harness is warm.

---

## 0:00–0:20 · The problem

**Say:**
"AI can write tests in seconds. The problem is that a lot of them pass no matter what. An empty test body passes, and so does a test that only checks that something rendered. You end up with a green suite that catches nothing. We wanted generated tests you can actually trust."

**Show:** a trivial "test" that passes on any component (`expect(page).toBeTruthy()`), then a big green checkmark with a question mark over it.

---

## 0:20–1:00 · Component + story in, spec out

**Show** `examples/DataTable.tsx` briefly (selection with a `Set`, filtering, row + delete callbacks), then `examples/DataTable.story.md` (15 acceptance criteria in plain English).

**Run:**
```bash
npx ts-node src/cli.ts generate examples/DataTable.tsx examples/DataTable.story.md
```

**Open** `tests/e2e/DataTable.spec.ts` and point out:
- the header: `13 of 15 criteria asserted; 2 marked test.fixme()`
- `// derived by rule: bulk-action`: every test says which rule produced it
- "Delete button on each row triggers onDelete callback **with row id**": the test checks the *argument*, not just that a callback fired
- the two `test.fixme()` entries: "we can't prove these, so we don't pretend to"

**Say:** "Every criterion becomes either a real assertion or an honest 'pending.' Never an empty test that passes."

---

## 1:00–1:40 · All 11 components, then run them

**Run:**
```bash
npm run testgen:all
npm test
```

**Say (numbers from the output):**
"157 acceptance criteria across 11 components. 138 became real assertions and 19 are marked pending. Generation takes milliseconds and is fully deterministic. All 138 pass."

---

## 1:40–2:30 · The proof: we planted 28 bugs

**Say:** "A green suite means nothing unless it would go red on broken code. So we planted 28 realistic bugs, one at a time."

**Show** the list in `scripts/mutation-check.ts` (pick three to read aloud):
- `onDelete` gets the row index instead of the id
- Modal's cancel button confirms instead of closing
- `onSubmit(email, password)` arguments swapped

**Show** `reports/mutation-generated.json` or the log output: `caught 27 of 28 planted bugs`

**Say:** "Our first version produced 63 green tests. Against the same 28 bugs, they caught 3. That's the trap we built this to get out of."

**Bonus beat:** "It also found two real bugs in components *we* wrote by hand: a drop zone that says 'click to select' but doesn't open the picker, and tabs whose `aria-controls` point at elements that don't exist." Show the git diff of the fix.

---

## 2:30–2:50 · Built with IBM Bob

**Show:** Bob IDE with this repo open. Open `bob_sessions/02-heldout-rating-component.md` and scroll to Bob's report table.

**Say:** "To check we weren't just memorizing our own examples, we had IBM Bob write a component we'd never seen: a star rating, built without reading our code. We froze our rules first. TestGenAI asserted 4 of its 12 criteria and honestly marked the rest pending. Then Bob audited the tests and caught a bug in *our* generator: one test asserted the opposite of its requirement. We fixed that for every rule, not just this one."

**Show:** `git log --oneline` with the three commits: *Held-out eval…*, *Fix callback polarity bug found by Bob…*, *Generalize rules for two-state components (Toggle: 3 -> 10 of 10)*.

---

## 2:50–3:00 · Close

**Say:** "TestGenAI: generated tests that tell you the truth. What it can prove, it asserts. What it can't, it flags. And we measured it by breaking the code on purpose."

---

## Q&A prep

- **Is this an LLM?** No. The generator is deterministic static analysis plus 31 named rules, so it's reproducible, offline, and every assertion is traceable to the rule that produced it. Bob wrote new components to test it, and audited the output (see `bob_sessions/`).
- **How well does it generalize?** Measured, not claimed: 4 of 12 on a component written blind by Bob. The rest are pending, never faked.
- **What does it miss?** Visual/animation claims ("icon rotates") and numeric layout rules ("max 5 page numbers"). Those stay `test.fixme()`.
- **Does it work on other codebases?** It handles common React patterns (useState, props, conditional rendering, lists, handlers). It has been tested on 13 components, 2 of them written by Bob, but not yet on a third-party repo.
- **Why should I trust the 138 passes?** Because of the mutation check: the same tests go red on planted bugs.

## Recording checklist
- [ ] Terminal font 20pt+, dark theme
- [ ] Harness already warm (run once before recording)
- [ ] No `.env` or keys visible on screen
- [ ] Final: MP4, about 3 minutes
