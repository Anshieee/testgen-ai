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

<!-- TODO: fill in with what you actually did in Bob IDE. Show a real Bob task
     session on screen, e.g. Bob writing a user story for a new component,
     then TestGenAI turning it into a passing spec. -->

**Show:** Bob IDE with this repo open, plus the `bob_sessions/` folder.

---

## 2:50–3:00 · Close

**Say:** "TestGenAI: generated tests that tell you the truth. What it can prove, it asserts. What it can't, it flags. And we measured it by breaking the code on purpose."

---

## Q&A prep

- **Is this an LLM?** No. The generator is deterministic static analysis plus 28 named rules, so it's reproducible, offline, and every assertion is traceable to the rule that produced it. Bob is how we built and extend it (see `bob_sessions/`).
- **What does it miss?** Visual/animation claims ("icon rotates") and numeric layout rules ("max 5 page numbers"). Those stay `test.fixme()`.
- **Does it work on other codebases?** Common React patterns (useState, props, conditional rendering, lists, handlers). It hasn't been tested on a third-party repo yet, so we'd say that directly if asked.
- **Why should I trust the 138 passes?** Because of the mutation check: the same tests go red on planted bugs.

## Recording checklist
- [ ] Terminal font 20pt+, dark theme
- [ ] Harness already warm (run once before recording)
- [ ] No `.env` or keys visible on screen
- [ ] Final: MP4, about 3 minutes
