# NEXAUTO system brief

Every member reads this before any task, then the docs its own brief lists.
It was written from the team's onboarding on 2026-12-05; every statement was
checked against the code by the Lead Orchestrator. Line numbers are from that
day and drift; search by the function name.

## 1. What NEXAUTO is for

- A workshop operations app for car repair shops: check-in, inspection,
  quotation, service, payment, parts and purchasing, customers and follow-ups,
  a 3D car view, and analysis.
- One codebase serves many workshop companies. Each sets its own prices, lists,
  wording, timings and role permissions; companies never see each other.
- Used by the **owner**, **manager**, **service advisor** (front desk, often a
  desk screen) and **technician** (a phone at the car).
- What matters most to a workshop: every job is priced from the shop's own
  lists; the customer approves before work starts; stock and follow-ups stay
  correct; money counts as revenue only once it has arrived; nothing is lost.

## 2. How a job moves

| Stage | Who | What happens |
|---|---|---|
| Check-in | anyone with `checkin` | New customer needs a unique phone, a new car a unique plate. One open job per car. Mileage at least the last visit's. The checklist is copied onto the job; a technician is assigned. |
| Inspection | anyone on the job | Every point marked Good, Attention or Problem before it can finish; then the job moves to quotation with the quote in draft. |
| Quotation | `additems` adds lines (technicians included; their own words are saved unpriced); `edit` prices, discounts and sends | Discount stops at the `discountCap` setting unless the person has `discount`. Sending needs at least one line and nothing unpriced. Any change after sending puts it back to draft. |
| Customer's answer | `approve` | Approved reserves every part (refused if any part is short) and moves to in service. Declined closes the job and adds a follow-up. |
| In service | anyone on the job | New lines are extra work: priced, then approved with `approve`, which reserves their parts. Work done moves to awaiting payment. |
| Payment | `pay` | Blocked while a line is unapproved or unpriced. One payment of the full total. Stock is deducted, the job completes, follow-ups are created. "Money not arrived yet" makes it **Money owed**, kept out of revenue until someone with `pay` settles it. |

Roles are permission flags, not names (`BASE_PERMS`, `perms()`, `can()`):
- Owner: everything, always (forced in code; its row cannot be changed).
- Manager: everything except `staff`.
- Advisor: no cost, revenue, discount above the cap, `config` or suppliers.
- Technician: check-in and adding lines, on their own jobs only, no prices.
- The owner can change any other role in Settings → Roles.

## 3. How it is built today

- `index.html` is the whole app: one ES5 IIFE, one click handler switching on
  `data-action` (plus a change handler and the modal submit). A click changes
  the global `DB`; `refresh()` calls `save()`, which writes the whole `DB` as
  JSON to `localStorage[KEY]`; the view is redrawn.
- `KEY` is separate per copy (production, `_uat`, `_dev`; `APP_ENV` comes from
  the `/uat/` or `/dev/` path). If `DB.v !== 8` or the data cannot be read, the
  app reseeds. There is no migration code: bumping `KEY` and `DB.v` wipes every
  visitor's data, so do it only for a field the code cannot live without.
- A workshop's values live in `DB.settings` with a `DEFAULT_*` fallback;
  `timing()` and the other readers fall back key by key.
- Totals are never stored; `totals()` works them out from the lines, using
  **today's** tax rate (see weak spots).
- The 3D car uses three.js r149 loaded once by `loadThree()`; the dashboard hero
  car draws only at 900px or wider and not when the device asks to save data.
- Releases: every push runs `npm test`. `dev` publishes at once to `/dev/`;
  `uat` and `main` need a pull request and an approval, which moves the
  `live-uat` or `live-production` tag. Each build publishes **only
  `index.html`** for the three copies; any new file needs `deploy.yml` changed.
- Tests: `npm test` runs `tests/suite.js` (jsdom) in three processes. 821
  checks in 60 numbered sections at v0.31.3. New behaviour gets a new section.

## 4. Supabase: built, not connected

- Project **Workshop** (`husxhiselngcqjyaxdzm`), the only one this project
  uses. 25 tables, no company data. Every row has `shop_id`; references are
  composite `(shop_id, id)` foreign keys so they cannot cross companies.
- `private.shop_id()`, `app_role()`, `can()`, `order_visible()`,
  `customer_visible()` read the caller's active profile on every statement, so
  deactivating someone takes effect at once.
- Cost and price columns are withheld from `authenticated` and served only by
  checked functions (`part_prices()` and others). `create_shop` needs a
  confirmed email, allows one company per account, and copies
  `platform_defaults` (generated from the app's `DEFAULT_*` by
  `supabase/extract_defaults.js`).
- `supabase/run.js` reads only `~/.supabase/workshop-token` or
  `SUPABASE_ACCESS_TOKEN`; `apply` replays every migration file. The isolation
  suite (107 checks) always rolls back. There are no separate dev or UAT
  databases yet.
- Left to build: the write functions (check-in, approve, payment and the rest),
  sign-in and invites in the app, the data layer replacing about 50 direct
  writes, paging, realtime, photo uploads.

## 5. Rules every member keeps

1. **Withhold, do not hide.** A control a role may not use must be left out of
   the page, and its handler must check `can()` and the job's stage. CSS hiding
   stops nothing: onboarding proved a technician could change the owner's
   password through a hidden button.
2. **Nothing a company might change is fixed in code.** A setting with a
   `DEFAULT_*` fallback; on Supabase, rerun `extract_defaults.js` and add a
   migration.
3. **Every action must be safe to run twice and in the wrong stage.** Receiving
   a purchase order twice doubled the stock.
4. **Money is worked out once and kept.** Discounts must hold when lines change;
   paid jobs must not change when settings change.
5. **One company never reaches another.** Every new table: `shop_id`,
   `unique(shop_id, id)`, composite foreign keys, `(select private.shop_id())`
   first in each policy, and its own isolation checks.
6. **Never lose a workshop's data without a typed confirmation.**
7. `me()` falls back to the first owner when the session user is missing.
   Never carry that into the Supabase data layer.

## 6. Known weak spots

Checked and listed in `docs/team/reviews/2026-12-05-onboarding.md` and
`2026-12-03-first-look.md`. The worst: "Create your workshop" wipes an existing
workshop with no sign-in or confirmation; the discount cap can be beaten by
removing a line; a tax change rewrites past revenue; many handlers do not
re-check permissions (the docs claim they do); the planned database rules let a
plain update change a job's stage, stock, or the only owner.

## 7. What each role watches for

**Business Analyst**
- Write rules against permission flags, not role names.
- Every refusal needs its own acceptance criterion, including "forcing it is refused".
- No job can be cancelled today; no "approved, waiting for parts" state exists.
- Check the docs against the code; the code is what users get.

**System Architect**
- Plain UPDATE policies must not get around the planned one-step functions.
- No company time zone yet; no idempotency key on payments.
- All three copies share one browser storage origin. Production needs its own domain before real sign-ins.
- The permission matrix is stored as booleans in the app and 1/0 in `platform_defaults`. A new key needs a data migration.

**UI/UX Designer**
- (added after the UI/UX review)

**Developer**
- (added after the Developer's onboarding)

**Code Reviewer**
- For every handler, check `can()`, the stage, and a second run.
- Treat any `data-staff` or `data-config` control still in the page as clickable.
- Test gaps: forced clicks for users, roles, timings, lists, payment, discount and purchase orders; wrong-stage and second runs; money after setting changes; data loss.
- Weak checks to strengthen: §4 (`()=>true`), §38 (passes on the CSS flag alone), §60 (parts compared by count only).

## 8. Questions waiting for the owner

- Should a job be cancellable, at which stages, and by whom?
- Should revenue include tax? Should the tax rate be fixed onto the job when the quote is sent?
- Expired quote: refuse, warn, or allow?
- Should an existing workshop be protected from "Create your workshop" (sign-in or typed confirmation)?
