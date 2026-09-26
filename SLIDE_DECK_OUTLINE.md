# Slide deck

The deck is built as a Claude Slides artifact, **"TestGenAI — every test proves itself"** (11 slides; export it as PDF or PowerPoint from the deck's Share/Export menu). Every number on it comes from a file in `reports/` or `bob_sessions/`.

| # | Slide | Source of its numbers |
|---|---|---|
| 1 | AI-written tests can lie. TestGenAI makes every test prove itself. | none |
| 2 | Green is not the same as useful: v1 wrote 63 green tests that caught 3 of 28 planted bugs | `reports/mutation-baseline.json` |
| 3 | Three layers: Generate, Audit (IBM Bob), Prove (`testgen verify`) | `src/` (rule count) |
| 4 | Catching a lie in the act: round 4's green test, flagged by `verify` | `reports/verify-Counter-r4.json` |
| 5 | The proof: planted bugs and auto-derived mutants across all components | `reports/mutation-generated.json`, `reports/verify-*.json` |
| 6 | Blind rounds: 6 components Bob wrote without seeing our code; all 17 flawed tests flagged by Bob | `reports/heldout.json`, `bob_sessions/01–05, 08` |
| 7 | One component, the whole loop: Counter from 0/10 to 10/10, and a real bug Bob fixed | `bob_sessions/04, 07`, `tests/r4/` |
| 8 | Bob writes the tests we couldn't: Pagination layout bugs 1/4 → 4/4 | `reports/mutation-pagination-*.json`, `bob_sessions/06` |
| 9 | Built with IBM Bob: MCP server, Test Engineer mode, 8 sessions | `bob_sessions/README.md` |
| 10 | Limits, honestly, and what is next | none |
| 11 | Close: "Don't trust a green test. Make it prove itself." + repo link | add the GitHub URL |
