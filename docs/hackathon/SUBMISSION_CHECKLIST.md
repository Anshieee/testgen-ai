# Submission Checklist: IBM Bob 2.0 Hackathon

**Deadline:** Sunday Sept 27, 2026, 12:00 PM ADT. Confirm the exact time on the lablab.ai event page.

## Must-have, or risk disqualification
- [x] **`bob_sessions/`** in the repo: 8 exported Bob IDE task session reports (markdown) + a consumption-summary screenshot for each (see `bob_sessions/README.md`)
- [x] Exports checked for credentials and API keys (none; `.env` is gitignored, and git history contains only the `your_api_key_here` placeholder)
- [x] IBM Bob is a core part of the project: MCP server (`.bob/mcp.json`), 🧪 Test Engineer mode (`.bob/custom_modes.yaml`), testgen skill (`.bob/skills/testgen`), 6 blind rounds, gap tests, a real bug fix
- [ ] Re-read the event's own submission rules on lablab.ai (fields, video length, required links)

## Repo (you, on the Mac, in `~/Documents/testgen-ai`)
- [ ] Create a **public** GitHub repo named `testgen-ai` (github.com → New repository; no README/licence, the repo has them)
- [ ] Push:
  ```bash
  cd ~/Documents/testgen-ai
  git remote add github https://github.com/pranuthi777/testgen-ai.git
  git push -u github master
  ```
- [ ] Put the repo URL in the deck's last slide (placeholder `[github.com/____/testgen-ai]`)

## Demo video (~3 min), see DEMO_SCRIPT.md
- [ ] Before recording: `npx vite` in one terminal; `npx ts-node src/cli.ts report` and open `reports/index.html`
- [ ] Record, following the script
- [ ] Upload (YouTube unlisted or Loom), and put the link in the submission form

## Slides
- [x] Deck built as a Claude Slides artifact ("TestGenAI — every test proves itself"), every number from `reports/`
- [ ] Add the repo URL to the last slide, then export as PDF (or share the link) for the submission form

## Final check (right before submitting)
```bash
npm install
npm run testgen:all        # regenerates tests/e2e byte-identical: `git status` stays clean
npx playwright test        # expect 201 passed, 23 skipped (the honest test.fixme() criteria), 0 failed
git status                 # clean
```
