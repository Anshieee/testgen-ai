# Submission Checklist: IBM Bob 2.0 Hackathon

**Deadline:** Sunday Sept 27, 2026, 12:00 PM ADT. Confirm the exact time on the lablab.ai live page.

## Must-have, or risk disqualification
- [ ] **`bob_sessions/` folder in the repo** with:
  - [ ] exported Bob IDE task session reports (markdown), one per relevant task
  - [ ] screenshots of each task's "task session consumption summary"
  - [ ] all credentials and API keys removed from those exports
- [ ] Bob IDE clearly used as a core part of building the project (README "Built with IBM Bob" section filled in)
- [ ] Double-check the Bob 2.0 event's own rules (lablab live page or invite email). The requirement above comes from lablab's IBM Bob hackathon guide (May 2026).

## Repo
- [x] Generated specs committed (`tests/e2e/`) so judges can read the output
- [x] Every number in README is reproducible by a listed command
- [x] No fabricated metrics in any doc
- [x] `.env` is gitignored, and no keys are in the repo
- [ ] README: fill in the "Built with IBM Bob" section and delete the TODO comment
- [ ] Repo is public (or judges have access), and the repo link is in the slides

## Demo video (~3 min), see DEMO_SCRIPT.md
- [ ] Recorded, with the Bob segment showing a real Bob session
- [ ] Uploaded, with the link in the submission form

## Slides, see SLIDE_DECK_OUTLINE.md
- [ ] 8 slides built, with slide 7 filled from bob_sessions/
- [ ] Exported as PDF

## Final check (run right before submitting)
```bash
npm install && npm run build
npm run testgen:all        # expect 138 asserted, 19 pending
npm test                   # expect 138 passed, 19 skipped
git status                 # clean
```
