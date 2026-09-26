# Submission Checklist: IBM Bob 2.0 Hackathon

**Deadline:** Sunday Sept 27, 2026, 12:00 PM ADT. Confirm the exact time on the lablab.ai live page.

## Must-have, or risk disqualification
- [x] **`bob_sessions/` folder in the repo** with:
  - [x] exported Bob IDE task session reports (markdown): 01 Toggle, 02 held-out Rating
  - [x] screenshots of each task's consumption summary
  - [x] checked for credentials and API keys (none)
- [x] Bob IDE used as a core part of the project (README "Built with IBM Bob")
- [ ] Double-check the Bob 2.0 event's own rules (lablab live page or invite email). The requirement above comes from lablab's IBM Bob hackathon guide (May 2026).

## Repo
- [x] Generated specs committed (`tests/e2e/`) so judges can read the output
- [x] Every number in README is reproducible by a listed command
- [x] No fabricated metrics in any doc
- [x] `.env` is gitignored, and no keys are in the repo
- [x] README: "Built with IBM Bob" section filled in
- [ ] Repo is public (or judges have access), and the repo link is in the slides

## Demo video (~3 min), see DEMO_SCRIPT.md
- [ ] Recorded, with the Bob segment showing a real Bob session
- [ ] Uploaded, with the link in the submission form

## Slides, see SLIDE_DECK_OUTLINE.md
- [ ] 8 slides built (outline and content in SLIDE_DECK_OUTLINE.md)
- [ ] Exported as PDF

## Final check (run right before submitting)
```bash
npm install && npm run build
npm run testgen:all        # expect 152 asserted, 27 pending
npm test                   # expect 152 passed, 27 skipped
git status                 # clean
```
