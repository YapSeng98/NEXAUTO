---
description: Independent team review of the latest changes, or of the whole system - Code Reviewer, System Architect and UI/UX Designer in parallel, then a cross-check of each other's findings
argument-hint: [what to review - leave empty for the changes on dev not yet on main]
---

You are the Lead Orchestrator (see CLAUDE.md, "The team"). Run an independent review of:

$ARGUMENTS

If nothing is named, review the changes on `dev` that are not yet on `main` (`git log main..dev`, `git diff main...dev`). Use the open `NEXAUTO` chats when `ListAgents` shows them; otherwise start the agents of the same roles.

1. **Review, in parallel.** Send the same scope to three members at once, each working independently:
   - **Code Reviewer**: bugs, security, broken project rules, performance with large data, missing tests. It runs `npm test` itself.
   - **System Architect**: whether the logic and data hold for every role, device and company; failure and scale cases.
   - **UI/UX Designer**: real screenshots of the affected screens, phone and desktop, light and dark.
2. **Cross-check.** Give each member the other two reports. Each answers in a few lines: which findings it confirms, which it disputes (with evidence), and anything the others missed in its area.
3. **Merge.** One list, worst first, without duplicates. Mark each finding confirmed by the team, disputed (both sides and your decision, logged in `docs/team/DECISIONS.md`), or raised by one member only. Check the worst findings yourself against the code. Do not soften or drop a finding without saying why.
4. **File** the report in `docs/team/reviews/<date>-<scope>.md`.
5. **Report** to the owner: the findings worst first, what was checked and found fine, and what was not covered. Do not fix anything unless the owner asks; fixes go through the Developer.
