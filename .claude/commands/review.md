---
description: Independent team review of the latest changes, or of the whole system - Code Reviewer, System Architect and UI/UX Designer in parallel
argument-hint: [what to review - leave empty for the changes on dev not yet on main]
---

You are the Lead Orchestrator (see CLAUDE.md, "The team"). Run an independent review of:

$ARGUMENTS

If nothing is named, review the changes on `dev` that are not yet on `main` (`git log main..dev`, `git diff main...dev`).

1. Send the same scope to three members at once, each working independently:
   - **Code Reviewer**: bugs, security, broken project rules, performance with large data, missing tests. It runs `npm test` itself.
   - **System Architect**: whether the logic and data hold for every role, device and company; failure and scale cases.
   - **UI/UX Designer**: real screenshots of the affected screens, phone and desktop, light and dark.
2. Wait for all three. Merge their findings into one list, worst first, removing duplicates and noting where they disagree. Do not soften or drop a finding without saying why.
3. File the report in `docs/team/reviews/<date>-<scope>.md`.
4. Report to the owner: the findings worst first, what was checked and found fine, and what was not covered. Do not fix anything unless the owner asks; fixes go through the Developer.
