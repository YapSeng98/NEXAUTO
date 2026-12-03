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
  06-signoff.md         BA (each acceptance criterion met?), Architect (built as designed?), UI/UX (screens ready?)
  07-summary.md         Lead Orchestrator: what was built, how each finding was resolved, what was verified, status
```

Every hand-over ends with **For the next member**, **Questions** and
**Challenges**. The Lead Orchestrator answers or routes each one before the next
step and writes the answer under it in the same file, so the next member sees
the whole conversation, not only the conclusion.

## How members talk

- **Through the folder.** Each member reads every earlier hand-over before
  starting. Nothing important lives only in one chat.
- **Directly, for questions.** Open chats (`NEXAUTO BA`, `NEXAUTO Architect`,
  `NEXAUTO UI-UX`, `NEXAUTO Developer`, `NEXAUTO Reviewer`) may ask each other
  questions about the current task with `SendMessage`, and copy `NEXAUTO Main`
  on anything that changes a document or a decision. Work is assigned only by
  the Lead Orchestrator.
- **Cross-checking.** In a review, each member reads the others' findings and
  confirms, disputes or adds. At the end of a feature, each member signs off in
  its own area.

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
