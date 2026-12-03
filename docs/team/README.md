# How the NEXAUTO team hands work over

The team's rules are in [CLAUDE.md](../../CLAUDE.md) ("The team"); each member's
brief is in [`.claude/agents/`](../../.claude/agents). This folder is where the
members' work is kept, so nothing depends on any one chat's memory.

## One folder per feature

```
docs/team/<feature-slug>/
  00-request.md         the owner's words, unchanged
  01-requirements.md    Business Analyst: rules, journeys, user stories, acceptance criteria, open questions
  02-architecture.md    System Architect: data and database, app changes, security, failure and scale, test plan
  03-ui.md              UI/UX Designer: layout for phone and desktop, wording, states; later the screenshot review
  04-build.md           Developer: what changed and why, new checks, the test result line
  05-review-1.md        Code Reviewer: findings worst first and the verdict
  05-review-2.md        ... one per round, until approved
  07-summary.md         Lead Orchestrator: what was built, how each finding was resolved, what was verified, status
```

Whole-system and ad-hoc reviews go in `docs/team/reviews/<date>-<scope>.md`.

## Decisions

When members disagree, the Lead Orchestrator decides on the evidence and writes
it in [DECISIONS.md](DECISIONS.md): the date, the question, the options, what
was decided, and why. A later member reads it before reopening the question.

## Starting work

- `/feature <what you want>` runs a feature through every step.
- `/review [scope]` runs an independent review by the Code Reviewer, System
  Architect and UI/UX Designer at once.
- Or ask for one member directly: "Ask the NEXAUTO Reviewer to check the payment
  flow."
