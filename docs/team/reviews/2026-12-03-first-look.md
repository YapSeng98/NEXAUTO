# First look — 2026-12-03

Each member was asked to read its brief and name one gap or risk, without
changing anything. The Lead Orchestrator checked every point against the code
before filing it. Nothing here is fixed yet; each item goes through `/feature`
or the Developer when the owner picks it up.

| # | From | Point | Checked | Status |
|---|---|---|---|---|
| 1 | Business Analyst | A quote past its validity date can still be approved. Every quote prints "valid for N days" (`quoteValidDays`), but `doApprove()` only checks the `approve` permission and stock. | Confirmed: `doApprove()` never compares the date. | **Owner to decide:** refuse, warn, or allow an expired quote. |
| 2 | Business Analyst | `docs/PROCESS.md` line 50 says "Advisors are capped at 10%", but the cap is the `discountCap` setting (default 10) and applies to anyone without the `discount` permission. | Confirmed. | Doc fix for the Developer. |
| 3 | System Architect | The read rules on `inspection_items`, `order_items`, `job_notes` and `order_events` call `private.order_visible(order_id)` on every row, with no `shop_id = (select private.shop_id())` filter in front (`supabase/migrations/20261202000001_schema.sql`, around lines 630-642). It is still safe but slow with a year of data, against `docs/SUPABASE_PLAN.md` ("worked out once per query"). | Confirmed by reading the rules. Not measured. | Fix before real company data: add the `shop_id` filter in front, then re-run the isolation suite. |
| 4 | Code Reviewer | Clear test data: (a) kept screen state might still point at deleted jobs; (b) in production one `confirm()` and a screen-only owner check guard a full wipe. | (b) is partly wrong: the owner check `can("staff")` is in the click handler, not just on the screen. The car view state is cleared; list filters are plain text. | Open question for the Supabase phase: how deleting real company data is guarded (typed confirmation, export first, or no clear in production). |
| 5 | Code Reviewer | The check "keeps settings, prices, schedule" in `tests/suite.js` compares only counts and `settings`, so a lost price or schedule entry would pass. | Not yet checked. | Test gap for the Developer. |
