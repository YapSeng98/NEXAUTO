# NEXAUTO

Workshop operations app for car repair shops: check-in, inspection, quotation,
service, payment, parts and purchasing, customers, a 3D car view, analysis.
One codebase serves many workshop companies, each kept apart.

## How the project is built

- `index.html` is the whole app: HTML, CSS and JavaScript in one IIFE, ES5 style
  (`var`, function declarations), no framework, no build step. The page is
  re-rendered per view; every click goes through one handler that switches on
  `data-action`. Permissions go through `can(key)`; a workshop's own values live
  in `DB.settings` with a `DEFAULT_*` fallback — nothing a company might change is
  fixed in code.
- Styles are appended in layers; the last layer wins. Add to the last layer
  (v0.31 studio and phone pass) rather than editing base rules. Colours are theme
  tokens that work in light and dark.
- Data is saved in the browser per copy of the app (production, `/uat/`, `/dev/`
  each keep their own). The real backend is the Supabase project **Workshop**
  (`husxhiselngcqjyaxdzm`): schema, row-level security and the isolation suite
  are in `supabase/`; it holds no company data yet.
- Docs: `docs/ARCHITECTURE.md`, `DATA_MODEL.md`, `PROCESS.md`, `ROLES.md`,
  `SECURITY.md`, `SUPABASE_PLAN.md`, `SCALE.md`, `RELEASES.md`, `TEST_REPORT.md`.

## Tests

- `npm test` runs the browser test suite (`tests/suite.js`, jsdom) in three
  fresh processes and prints `TOTAL: N passed, N failed`. All must pass before
  anything is pushed. New behaviour gets its own numbered section of checks.
- Screens are checked in a separate headless Chrome against a local server
  (`python3 -m http.server 8781`), never in the owner's own browser. Stop both
  afterwards.
- `node supabase/run.js isolation` runs the database isolation suite; it needs a
  Workshop access token in `~/.supabase/workshop-token` and must never use any
  other saved Supabase login.

## Releases

Every change starts on `dev`; it publishes to `/dev/` by itself. `uat` and
`main` change only through pull requests, and each publish waits for the
owner's approval (`docs/RELEASES.md`). Commit and push only when the owner has
approved that batch. A change is "done" only once the live page has been
checked to contain it.

## The team

The main session (the chat the owner talks to) is the **Lead Orchestrator**. It
receives tasks, assigns them, passes findings between members, resolves
disagreements, checks every step, and reports to the owner. Members are
specialists in `.claude/agents/`:

| Member | Agent | Changes files? | Hands over |
|---|---|---|---|
| Business Analyst | `business-analyst` | No | `docs/team/<feature>/01-requirements.md` |
| System Architect | `system-architect` | No | `02-architecture.md` |
| UI/UX Designer | `ui-ux-designer` | No | `03-ui.md` |
| Developer | `developer` | **Yes — the only one** | code, tests, docs, `04-build.md` |
| Code Reviewer | `code-reviewer` | No | `05-review-N.md` |

Workflow for a feature:
1. Business Analyst: requirements, rules, user stories, acceptance criteria.
2. System Architect and UI/UX Designer: technical and screen design, in parallel.
3. Developer builds it on `dev` and runs the full suite.
4. Code Reviewer inspects the actual change independently.
5. Findings go back to the Developer; the Reviewer verifies each fix. Repeat
   until approved.
6. Team sign-off: the Business Analyst checks every acceptance criterion, the
   System Architect checks it was built as designed, the UI/UX Designer reviews
   the real screens. One "not yet" sends it back to step 5.
7. The Orchestrator runs the tests and the screen checks itself, then reports
   to the owner with what was verified and what was not.

How the team talks:
- Every hand-over ends with **For the next member**, **Questions** (each
  addressed to one member or the owner) and **Challenges** (disagreements with
  an earlier document, with evidence). The Orchestrator answers or routes every
  question and challenge before the next step, and records the answers in the
  feature folder.
- Open chats may message each other directly with `SendMessage` to ask or
  answer a question about the current task. Only the Orchestrator assigns work.
  Anything that changes a document or a decision is copied to `NEXAUTO Main` in
  one line.
- In a review, each member reads the others' findings and confirms, disputes
  with evidence, or adds, so the owner gets one list the team stands behind.

Two ways the team works:
- **Standing chats.** Each member can have its own open chat, named with the
  `NEXAUTO` prefix so it never mixes with another project's sessions:
  `NEXAUTO Main` (the Orchestrator), `NEXAUTO BA`, `NEXAUTO Architect`,
  `NEXAUTO UI-UX`, `NEXAUTO Developer`, `NEXAUTO Reviewer`. The Orchestrator
  finds them with `ListAgents` and sends work with `SendMessage` to the chat's
  name. A chat keeps what it learned between tasks. Keep all of them in the same
  permission mode, or messages wait for approval.
- **Fresh agents.** When a chat is not open, or when a fresh, independent look is
  wanted (a second review, parallel designs), the Orchestrator starts the agent
  of the same role from `.claude/agents/`. It starts with no memory of earlier
  work, so give it the feature folder.

Commands: `/feature <request>` runs a feature through every step;
`/review [scope]` runs the Code Reviewer, System Architect and UI/UX Designer
at once. Hand-overs live in `docs/team/` (see its README); decisions between
members are logged in `docs/team/DECISIONS.md`.

The team setup (`CLAUDE.md`, `.claude/`, `docs/team/`) is kept the same on
`dev` and `main`; it is configuration, not the app.

Rules for every member:
- Stay in your lane. Only the Developer edits the app; everyone else returns a
  document and the Orchestrator files it. After each step the Orchestrator checks
  `git status`, and changes outside a member's lane are sent back.
- Do not agree to keep the peace. Challenge with evidence; the Orchestrator
  decides and records why.
- Never claim anything works without running it. Never approve your own work.
- One member edits a file at a time; parallel work is for reading and designing.
- Never open tokens, keys, backups or people's private content.
