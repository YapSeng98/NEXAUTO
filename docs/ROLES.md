# Roles and permissions

## Roles

| Role | Who | Purpose |
|---|---|---|
| Owner | Shop owner | Full access, including user management |
| Manager | Workshop manager | Full operations and financials, no user management |
| Advisor | Service advisor, front desk | Customers, quotes and payments. Sees selling prices but not cost or profit |

Only the **owner** can manage users, rename the workshop and change sign-in policy (`staff`). Owners and **managers** share everything else that configures the shop (`config`).
| Technician | Mechanic | Inspection and repair on their own jobs only, with no prices |

## The matrix is editable

The table below is what the app **ships with**, not what it is stuck with. An
owner opens **Settings → Roles** and ticks what each role may do; changes apply
the moment they are ticked, to anyone already signed in on that device.

The owner column is fixed at everything and cannot be unticked. That is
deliberate: any other rule lets an owner remove the last permission capable of
restoring it and lock themselves out of their own workshop. The `perms()`
function forces the owner row on regardless of what is stored, so forcing the
disabled checkbox in devtools changes nothing.

## Permission flags

Each role maps to a set of flags in `BASE_PERMS` in `index.html`, and the
owner can change every row but their own under **Settings → Roles**.

| Flag | Meaning | Owner | Manager | Advisor | Technician |
|---|---|---|---|---|---|
| `cost` | See cost prices and profit on orders and parts; edit the parts list (a new part line, its price and cost) | ✓ | ✓ | – | – |
| `price` | See selling prices and totals | ✓ | ✓ | ✓ | – |
| `revenue` | See shop revenue, profit and reports | ✓ | ✓ | – | – |
| `purchase` | Purchase orders, receiving, stock adjustments | ✓ | ✓ | ✓ | – |
| `suppliers` | Add, rename and remove suppliers. Everyone can read the list | ✓ | ✓ | – | – |
| `staff` | Add, edit and deactivate users | ✓ | – | – | – |
| `all` | See every order and customer | ✓ | ✓ | ✓ | – |
| `edit` | Price lines, discounts, send quotes | ✓ | ✓ | ✓ | – |
| `lineprice` | Change prices on a job: set a part or labour price that differs from the list. The lists keep their price (round 5) | ✓ | ✓ | ✓ | ✓ |
| `discount` | Discount beyond the shop's cap | ✓ | ✓ | – | – |
| `approve` | Record the customer's answer on a sent quote | ✓ | ✓ | ✓ | – |
| `checkin` | Check a vehicle in and link it to a customer | ✓ | ✓ | ✓ | ✓ |
| `config` | Edit the shop's lists and timings in Settings, the services list and the points rule | ✓ | ✓ | – | – |
| `additems` | Add parts and work to a job's quote | ✓ | ✓ | ✓ | ✓ |
| `pay` | Take payment | ✓ | ✓ | ✓ | – |

## Access rules

- **Technicians** only see orders where they are the assigned technician, and only customers who have one of those orders. Opening any other order or customer is refused, even from a link.
- **Technicians can check a vehicle in** (`checkin`), picking an existing customer or registering a new one. The job is assigned to them by default — otherwise it would disappear from their list the moment it was saved — and an advisor is recorded as the advisor of record. Check-in is the only write they have outside their own jobs' inspection and notes; it grants nothing else.
- **The inspection checklist, payment methods, part categories, stock adjustment reasons and customer tiers are all editable** by an owner or manager in Settings → Lists. Jobs copy the checklist at check-in, so editing it never rewrites a job already under way.
- **Any role on a job can edit its details** — technician, mileage and complaint — while it is open. A technician handing a job to someone else loses sight of it, so the app says so before and after the change. Editing details grants nothing else: prices, discounts and payment stay behind their own flags.
- **Technicians can add to a quote but never price it.** A part they pick up carries the price list's price and cost without showing either. Work they describe is saved unpriced and flagged, an advisor sets the price, and the quote cannot be sent while anything is still unpriced. They can delete only their own unapproved lines.
- **The quotation document opens for everyone on the job**, but a technician gets it as a job sheet: the findings, the work and the quantities, with the price columns and totals left out of the document rather than hidden in it.
- **Job notes are shared with everyone on the job.** Any role that can open an order can read the thread and add to it, including technicians. Notes are not price data and are never hidden by role. The thread becomes read-only once the job is completed or declined.
- **A discount stops at the shop's cap** (10% of the subtotal unless changed) for any role without `discount`. That is its own permission: it used to ride on seeing cost prices, so giving advisors cost visibility silently removed their cap.
- **Approving extra work is recording the customer's answer**, so it needs `approve`, the same as approving the quote.
- **A line nobody has priced cannot be approved or paid for.** Extra work a technician describes during service has to be priced before the customer can agree to it, and a job with an unpriced line cannot be paid.
- **Advisors** can count stock but cannot change cost or selling prices. A forced price change is ignored on save.
- **The master lists are owners' and managers' (round 5).** A new line on the parts list needs `cost`; the services list needs `config`. Both are checked when saving, not only by hiding the button. Adding stock to an existing part (Stock → Add part, pick it) and receiving a purchase order need `purchase`. Since round 6 the **Add part** button shows for every role with `purchase` (advisors included); without `cost` the dialog says a new part goes on the list through an owner or manager.
- **A price on a job may differ from the list (round 5).** With `price` and `lineprice` (on for every role by default) the price box in Add part and Add labor can be changed for that job only; the list keeps its price. The job line keeps the list price, who changed it and when, and Activity records it ("Minor service priced at $110 (list $120) by …"). Without `lineprice` the box is read-only and a changed price is refused on save. Pricing a line that has no list price (Others, or Needs pricing) stays under `edit`. Technicians have no `price`, so they never see the box: their picks carry the list price, and their Others lines go in as Needs pricing. The advisor's discount cap applies to the job Discount, not to line prices.
- **Inspection photos (round 5).** Anyone who can work the inspection can add photos while it is open. An item marked Attention or Problem needs a photo before Finish inspection; Good is optional. If a photo can't be kept on the device, an **owner or manager** (by role) may finish without it, giving a reason that is recorded on each item and in Activity; other roles are refused. Once finished, nothing in the inspection can change, for any role, from any screen or a stale tab.
- **Points (round 5)** are set in Settings → Money and quotes (`config`), off by default. Any role that takes payment (`pay`) can use a customer's points on the bill.
- **Quotes, discounts and work done re-check in their handler (round 6, QA #9).** Send quote needs `edit` and the Quotation step; a discount needs `edit` and the Quotation step (a forced change is refused and put back); Mark work done works only on a job in service that the person may see; approving needs a quote that was sent, and an expired one asks first. A receipt or tax invoice needs `price`. Removing a line (round 6 fixes) works only while the quote is open and the job is not paid, for anyone with `edit` or for the person who added an unapproved line; a forced click on a paid or closed job is refused.
- **Users are never deleted, only deactivated**, so their name stays on past jobs, payments and stock history.
- **The dashboard's analysis follows the same flags.** Money figures — revenue, profit, the average job, where the money comes from, money owed — need `revenue`; the declined value needs `price`. Without `all` every figure counts only the jobs the person is on, and the team, customer and cars-due cards are left out. Cards a role may not see are not built at all, rather than hidden.
- **Follow-ups added by hand need `edit`**, the same as booking or closing one.
- **Light or dark is everyone's own choice**, on each device, in Settings → General → Theme. It follows the device's own setting until someone picks one, and it is never saved in the workshop's data.
- **The words for each area of the car** (Settings → Lists) need `config`. **Numbering and the wording on the quotation and health report** sit with the workshop's details and need `staff`: they are the owner's.

## User safeguards

| Action | Rule |
|---|---|
| Demote or deactivate an owner | Blocked if they are the last active owner |
| Deactivate yourself | Blocked |
| Deactivate a user with open jobs | Blocked until the jobs are reassigned |
| Change a technician with open jobs to another role | Blocked until the jobs are reassigned |
| Add a user | The name must be unique among active users |

## Important: production security

In this demo, hidden fields are removed by the browser. In production, the server must:

1. Authenticate the user (login).
2. Filter rows, for example so technicians only get their own orders.
3. Strip fields before sending, so cost, profit and revenue never reach advisors or technicians.
4. Re-check every write, such as price edits, discounts over 10%, or payments by technicians.

## Who sets up the workshop

Settings is where a shop configures itself. Each card is gated by an existing
permission rather than by a hardcoded role, so an owner can move any of it.

| Settings card | Flag | Owner | Manager | Advisor | Technician |
|---|---|---|---|---|---|
| App colour | `config` | ✓ | ✓ | – | – |
| Workshop name | `staff` | ✓ | – | – | – |
| Workshop details (address, phone, business reg. no. (UEN)) | `staff` | ✓ | – | – | – |
| Money and quotes (currency, tax and GST registration no., discount cap, validity, points) | `config` | ✓ | ✓ | – | – |
| Users and sign-in policy | `staff` | ✓ | – | – | – |
| Roles | owner only | ✓ | – | – | – |
| Services and labour prices | `config` | ✓ | ✓ | – | – |
| The other lists | `config` | ✓ | ✓ | – | – |
| Timing | `config` | ✓ | ✓ | – | – |
| Suppliers | `suppliers` | ✓ | ✓ | – | – |
| Reset demo data | `staff` | ✓ | – | – | – |

The split is deliberate: a manager runs the shop day to day, so they set prices,
lists and timings. Anything that could lock people out — users, roles, the
shop's own identity — stays with the owner.

**Not all of these re-check the permission in their handler yet** (checked in
`index.html` on 2026-12-09, the same on `dev` and `main`). App colour, workshop
name and details, money and quotes, services, suppliers and reset demo data do:
forcing the button into the page and clicking it is refused, and there are tests
that do exactly that. Users (add, edit, remove), roles (the tick boxes and
Restore defaults), timing and the other lists do not: other roles don't see the
buttons, but a forced click from the browser's developer tools still works. The
same is true of "Take payment and close". These need fixing before real staff
sign in.
