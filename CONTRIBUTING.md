# Contributing to TestGenAI

Thanks for considering contributing! Whether you're fixing a bug, proposing a new deterministic assertion rule, adding a mutation operator, or improving docs, PRs are welcome.

## Development setup

Requirements: **Node.js 18+** and npm.

```bash
git clone https://github.com/pranuthi777/testgen-ai.git
cd testgen-ai
npm install
npx playwright install chromium
```

### Useful commands

```bash
npm run build         # Compile TypeScript (src/ -> dist/)
npm run typecheck     # Type-check without emitting
npm run test:unit     # Fast unit tests for mutation & lie-detector logic (no browser needed)
npm run testgen:all   # Regenerate all specs in tests/e2e/ (must be deterministic / byte-identical)
npx playwright test   # Run the full generated Playwright test suite
npm run mutation      # Run planted-bug checks against reports/
npm run mcp:smoke     # Smoke-test every MCP tool
```

To inspect what mutants `testgen verify` derives on any component without running Playwright:

```bash
npx ts-node --transpile-only src/cli.ts verify Counter --dry-run
```

## Ways to contribute

- **New mutation operators** in `src/auto-mutate.ts` — keep mutants valid TypeScript/TSX and avoid redundant or syntax-breaking edits.
- **Reducing lie-detector false alarms** in `findSuspects()` (`src/auto-mutate.ts`) — add a unit test reproducing the false alarm and verifying real suspects stay flagged.
- **New assertion rules** in `src/assertion-synthesizer.ts` — follow the refuse-rather-than-guess philosophy (if a rule cannot prove a criterion, leave it as `test.fixme()`).
- **Standalone / framework support** — better JSX parsing, Vitest/Component Testing runners, or custom harness adapters.
- **Docs & examples** — clearer MCP setup guides for OpenAI Codex, Claude Code, Cursor, Cline, or IBM Bob.

## Pull request checklist

1. Keep changes focused and well-scoped.
2. Run `npm run build` and `npm run test:unit`.
3. If you changed generator rules or parsing in `src/`:
   - Run `npm run testgen:all` and confirm all unaffected specs in `tests/e2e/` stay byte-identical (or explain every diff clearly in the PR).
   - Run `npx playwright test` (or let CI run it).
4. Add tests for new behavior or bug fixes.
5. Never commit secrets, `.env` files, or Playwright temp artifacts.

## Code of Conduct

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).
