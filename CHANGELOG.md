# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.1] - 2026-12-25

### Added
- `--format text|markdown` flag and `formatVerifyMarkdown()` helper for `testgen verify` so CI runs can output clean Markdown summaries for PR comments and `$GITHUB_STEP_SUMMARY` (closes #2).
- `format` input in `action.yml` that automatically appends Markdown summaries to `$GITHUB_STEP_SUMMARY` when set to `markdown`.
- Unit tests for `testFixtureProps()` covering variant matching, escaped quotes in test titles, and missing fixture files (closes #3), plus tests for `formatVerifyMarkdown()` and `--format` flag parsing.

## [0.2.0] - 2026-12-25

### Added
- Standalone flags for `testgen verify`:
  - `--file <path>` to mutate any React component file outside `examples/`
  - `--spec <path>` to run any Playwright spec file outside `tests/e2e/`
  - `--max <n>` to override `TESTGEN_MAX_MUTANTS`
  - `--out <path>` to customize the JSON report output path
  - `--dry-run` to inspect derived mutants without launching Playwright
  - `--fail-on-suspect` to exit non-zero in CI when a passing test is flagged as suspect
  - `--test-cmd <cmd>` to run a custom Playwright/test command for external repositories
- Reusable composite GitHub Action (`action.yml`) for running `testgen verify` in CI.
- Fast Node built-in unit test suite (`npm run test:unit`) covering mutant derivation, syntax validation, lie-detector suspect matching, false-alarm suppression, and CLI flag parsing.
- Open-source governance files: `LICENSE` (MIT), `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, issue templates, and PR template.
- Agent-agnostic MCP configuration examples for OpenAI Codex, Claude Code, Cursor, Cline, and IBM Bob.

### Changed
- Bumped package version from `0.1.0` to `0.2.0` to match `src/mcp-server.ts`.
- Added npm packaging metadata (`files`, `repository`, `homepage`, `bugs`, `engines`) and expanded keywords so `npm pack` produces a lean package without video/session assets.
- Reorganized hackathon-specific documents (`DEMO_SCRIPT.md`, `SLIDE_DECK_OUTLINE.md`, `SUBMISSION.md`, `SUBMISSION_CHECKLIST.md`) into `docs/hackathon/`.
- Updated `README.md` to lead with standalone CLI and agent-agnostic MCP usage while preserving every measured benchmark and blind-round result.
- Expanded `.github/workflows/testgen.yml` with a fast `unit-and-build` job alongside the full Playwright verification job.

## [0.1.0] - 2026-09-26

### Added
- Deterministic React + user-story to Playwright test generator with 57 named rules and honest `test.fixme()` fallbacks.
- Automatic mutation testing and lie detector (`testgen verify`) with 13 mutation operators and title-to-mutant suspect matching.
- MCP server (`src/mcp-server.ts`) exposing `testgen_analyze`, `testgen_generate`, `testgen_run`, and `testgen_verify`.
- HTML report dashboard (`testgen report`).
- 17 example components, 6 blind held-out evaluation rounds, planted-bug benchmarks (46/47 caught), and full IBM Bob Hackathon 2026 session logs.
