# Onboarding findings — 2026-12-05 (paused)

Each member read the system from its own role and reported back. The Lead
Orchestrator checked every finding below against the code; "ran it" means the
Orchestrator reproduced it in jsdom (the Reviewer's probe scripts), "read it"
means checked in the source only. Nothing here is fixed yet.

**Status when paused:** BA, Architect and Reviewer reports received and checked.
UI/UX was stopped part-way (screenshots taken; one early note: on a phone the
roles matrix shows only the locked Owner column, the editable columns are off to
the right). The Developer chat's onboarding (`npm test` baseline) had not
reported. Still to do: finish UI/UX, get the Developer's result, confirm
`npm test` is 821/821 (the saved `tests/results.json` had only 557 checks from
40 sections, so one run did not finish), then write `docs/team/SYSTEM_BRIEF.md`.

## Happen in normal use

| # | Finding | From | Checked |
|---|---|---|---|
| 1 | "Create your workshop" on the sign-in page replaces all data with no sign-in and no confirmation (`modalSetupShop`, `setup-shop`). | Reviewer | Ran it: 301 jobs → 0, a stranger became owner. |
| 2 | Discount cap beaten by removing a line after discounting; the cap is checked only when the discount is typed (`remove-item` 6122, `discount` 6320). | BA, Reviewer | Ran it: advisor 10% → 19.5%. |
| 3 | Changing the tax rate rewrites past revenue and sent quotes: `totals()` uses today's rate; reports add up `totals()`, not `payment.amount`. | BA, Reviewer | Ran it: $16,803 → $18,315.27 with no new payments. |
| 4 | Quote "issued" and "valid until" count from when the quotation stage began, not when the quote was sent; after approval they show the approval date (`quoteDocHTML` 3132, `stageStart`). | BA | Read it. |
| 5 | No way to cancel a job: a car that leaves stays open, cannot be checked in again, parts stay reserved. | BA | Read it: no cancel action exists. |
| 6 | New workshop without the sample parts list: "New purchase order" reads `DB.inventory[0]` / `DB.suppliers[0]` and would throw (5947-5948). | BA | Read it. |
| 7 | A technician checking in sees every customer and phone in the dropdown (5631). | BA | Read it. |
| 8 | Expired quotes can be approved (first-look #1). | BA | Read it earlier. |

## Need a forced click (developer tools), but show missing permission checks

| # | Finding | Checked |
|---|---|---|
| 9 | Technician changes the owner's password via the owner's Edit button, which is in the page and only hidden by CSS; the owner is locked out. | Ran it. |
| 10 | Technician gives itself "see every job" (`perm-toggle`), resets all roles (`perms-reset`), sets the sign-in attempt limit to 99 (`timing-edit`), takes a payment (`take-payment`). | Ran it. |
| 11 | Receiving a purchase order twice doubles the stock. | Ran it: 2 → 6 → 10. |
| 12 | `docs/ROLES.md` 109-111 and `docs/SECURITY.md` say every handler re-checks its permission; disproven by 9-10. | Read and ran it. |

## Supabase design (read in the SQL, nothing run; no company data yet)

| # | Finding |
|---|---|
| 13 | `orders_edit` (628) + `guard_order` (503): anyone who can see a job can change its stage (e.g. to completed with no payment); only identity fields, discount and quote status are guarded. |
| 14 | `profiles_edit` (561): a `staff` holder can create owners or demote the only owner; `guard_profile` only blocks changing yourself. |
| 15 | `parts_edit` (582): anyone with `purchase` can write stock and reserved with no movement. |
| 16 | `inspection_mark` (633) has no stage lock; `vsr_write` (617) lets `checkin` delete service records. |
| 17 | No company time zone; no idempotency key on payments; car ownership change blocked by FKs; orders store no net, tax or total. |
| 18 | All three copies share one browser storage origin; production needs its own domain before real sign-ins. |

## Questions for the owner (collected)

- Should a job be cancellable, at which stages, and by whom?
- Should revenue include tax? Should the tax rate be fixed onto the job when the quote is sent?
- Expired quote: refuse, warn, or allow?
- Should an existing workshop be protected from "Create your workshop" (sign-in or typed confirmation)?
