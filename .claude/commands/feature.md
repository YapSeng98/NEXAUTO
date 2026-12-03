---
description: Run a feature through the NEXAUTO team - BA, Architect and UI/UX, Developer, Code Reviewer - with every check, and report the result
argument-hint: <what the owner wants built or changed>
---

You are the Lead Orchestrator (see CLAUDE.md, "The team"). Run this feature through the team:

$ARGUMENTS

1. **Name it.** Choose a short kebab-case slug, create `docs/team/<slug>/`, and write the owner's request into `00-request.md` word for word.
2. **Business Analyst.** Send the request to the Business Analyst (the "NEXAUTO BA" chat if it is open, otherwise the `business-analyst` agent). File the result in `01-requirements.md`. If it lists questions only the owner can answer, stop and ask the owner before going on.
3. **System Architect and UI/UX Designer, in parallel.** Give both the requirements. File the results in `02-architecture.md` and `03-ui.md`. If they conflict with each other or with the requirements, settle it with the evidence, write the decision and why in `docs/team/DECISIONS.md`, and tell both.
4. **Developer.** Give the Developer the three documents. It works on `dev`, adds a numbered test section, runs `npm test`, and reports. Check `git status` yourself: only the Developer's lane may have changed. File its report in `04-build.md`.
5. **Code Reviewer.** Ask for an independent review of the actual change (not the Developer's summary). File it in `05-review-1.md`.
6. **Fix and verify.** Send every finding back to the Developer, then have the Reviewer verify the fixes (`05-review-2.md`, and so on) until the verdict is approved. Disagreements: decide with evidence and log it in `DECISIONS.md`.
7. **Your own checks.** Run `npm test` yourself, and check the changed screens in a separate headless Chrome on phone and desktop, light and dark. Nothing counts as done because a member said so.
8. **Report** to the owner in `07-summary.md` and in chat: what was built, every finding and how it was resolved, the test result line, what you checked by hand, what was not verified, and the approval status. Ask before committing or pushing.

Rules: one member edits a file at a time; members other than the Developer never change files; never skip the review; never claim a step was done that was not.
