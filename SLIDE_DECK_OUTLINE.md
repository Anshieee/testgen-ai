# TestGenAI: Pitch Deck Outline (8 slides, ~5 min)

Rule for every slide: each number must be one the repo reproduces (see README → Reproduce).

---

### 1 · Title
**TestGenAI: generated tests that tell the truth**
React component + user story → Playwright tests that catch real bugs.
Team: [names] · IBM Bob 2.0 Hackathon

### 2 · The problem
- Generating tests is easy. Generating tests you can **trust** is not.
- An empty test passes. A "renders without crashing" test passes. A green suite can catch nothing.
- Teams either review every generated test by hand or quietly stop trusting them.

### 3 · What TestGenAI does
- Input: `Component.tsx` + `Component.story.md` (plain-English acceptance criteria)
- Output: a Playwright spec where **each criterion becomes a real assertion or an explicit `test.fixme()`**
- Every test is labelled with the rule that produced it (`// derived by rule: close-action`)
- Deterministic and offline: same input, same spec, in milliseconds

### 4 · How it works (diagram)
Static analysis (props · state · setters · JSX tree · event → callback map)
→ 28 grounded rules (`disclosure`, `callback`, `navigation`, `aria`, `bulk-action`, …)
→ harness that renders each component with fixture variants and records every callback

A rule only fires when it can point to the code that makes the criterion true.

### 5 · Results
| Measure | Result |
|---|---|
| Acceptance criteria (13 components) | 179 |
| Real assertions | 152, all passing |
| Honestly pending (`test.fixme`) | 27 |
| **Planted bugs caught** (11 dev components) | **27 of 28** |
| **Held-out** component written blind by Bob | **4 of 12** correctly asserted, rest pending |

### 6 · The proof slide: we broke our own code 28 times
Show 3–4 mutations and the test that caught each one:
- `onDelete(row.id)` → `onDelete(index)`: caught by "Delete button … triggers onDelete callback with row id"
- Modal cancel button confirms instead of closing: caught by "Cancel button closes modal without confirming"
- `file.size > maxSize` → `>=`: caught by "Validates against maxSize prop"
- `onSubmit(email, password)` swapped: caught by "Form calls onSubmit with correct credentials"

**Before/after (same 28 bugs):** our v1 template generator produced 63 passing tests that caught **3**. The grounded generator's 138 passing tests catch **27**. Green is not the same as useful.

**Plus:** it found 2 real bugs in components we wrote by hand (drop zone click did nothing; tabs' `aria-controls` pointed at missing elements).

### 7 · IBM Bob as independent author and auditor
- **Bob task 01:** Bob wrote a Toggle component and story, then ran our tool: 3 of 10 criteria. Bob's report named the missing capabilities, and we generalized the rules: **10 of 10**.
- **Bob task 02 (held-out):** Bob picked and wrote a star Rating **without reading our code**, and we froze our rules first. Result: 4 of 12 correct, the rest honestly pending, and **Bob caught a generator bug** (a test asserting the opposite of its requirement).
- We fixed the root cause for every rule: a safety net that rejects any test contradicting its criterion.
- Total cost: about 2.5 of 40 Bobcoins. Reports and consumption screenshots are in `bob_sessions/`.

### 8 · Limits and next steps
- Honest limit: on unseen code, about 1 in 3 criteria are asserted today; the rest stay pending, never faked
- Next rules (from the held-out misses): item counts from `Array.from({ length })`, templated text, "this and all before it" classes, hover preview
- Next: run on a real open-source component library; auto-generate harness fixtures from prop types
- Repo: [link]

---

**Speaking tip:** lead with slide 6. "We planted 28 bugs and the generated tests caught 27 of 28" is the line judges will remember.
