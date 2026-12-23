# NEXAUTO

Workshop operations app for auto repair shops. It covers vehicle check-in, inspection, quotation, service, payment, parts inventory, purchasing, customer follow-ups and role-based access, in one page that works on phone and laptop.

**Live demo:** https://yapseng98.github.io/NEXAUTO/ · UAT: https://yapseng98.github.io/NEXAUTO/uat/ · development: https://yapseng98.github.io/NEXAUTO/dev/ — how a change moves between them is in [docs/RELEASES.md](docs/RELEASES.md)

> This is a working demo. All data is stored in your browser, so each visitor gets their own copy. Use **Settings → Reset demo data** to start fresh.

## Features

| Module | What you can do |
|---|---|
| Sign in | Each user has their own username and password, with a lockout after five failed attempts and a session that can be remembered or not |
| Home | Opens on a dark studio with the car that most needs attention, drawn in 3D in its own paint and plate (on a wide screen), an **On track** gauge — the share of open jobs still moving — and every car in the workshop with the step it is on. Below it, what needs doing now — revenue today, stalled jobs, the pipeline, follow-ups, low stock, quick actions — and **how the workshop is doing** over 7 days, 30 days, 90 days or 6 months: each headline figure against the period before with a trend line (revenue, profit, jobs, average job, check-ins, quote approval, check-in to paid, new customers), a revenue or jobs chart with its figures as a table, the job flow from check-in to paid, where the money comes from, the team, customer cars due for service with the ones to call first, customers new and returning, and the busiest days. Every role gets it, cut to what that role may see: a technician sees their own jobs and no money |
| Orders | Check in vehicles (search the customer by name, company, any phone number, plate or chassis no., or add a new one; take photos of the car as it came in), inspection (a photo for every item marked Attention or Problem, up to 3 an item; once finished it can't be changed), build and send quotes (Add part and Add labor fill the price from the list and let you change it for this job only, with remarks and "Others (not in the list)"; an empty or $0 price means it still needs a price), a printable customer quotation, approve or decline, extra-work approval, payment (customers can use their points), shared job notes |
| Money owed | Jobs closed on a promise to pay — what is outstanding, for how long, and a button to confirm it arrived |
| Stock | Parts with photos, on-hand, reserved and available stock, stock adjustments, purchase orders, receiving, suppliers, stock history. **Add part** searches the parts list: pick a part to add stock, or the same name from another supplier becomes its own line. The supplier's invoice (IO) number is optional when stock comes in or a purchase order is received, and shows in the stock history |
| Customers | Customer profiles (a person, or a company with a contact person), up to 5 contacts each, a name and a phone, for everyone who brings the car in (the first is the main one; check-in finds the car by any of them; a number already on another customer warns, then saves), multiple vehicles with a chassis no., a photo and paint colour, points earned at each check-in once the workshop turns them on, service history, lifetime spend, follow-ups raised by the app or added by hand (an insurance or road tax renewal, a promised call). A plate already on file is refused, however it is spaced; a phone number is one number with or without spaces or the workshop's country code (+65 8101 1001 = 8101 1001), and search finds it either way |
| Car view | The customer's own car in 3D — one model for every car, in its own paint and number plate — read three ways: **Inspection** (each area coloured by the job's checklist), **Service life** (every maintenance item, most urgent first, with where it is on the car; pick one and that exact part lights up and the camera goes to it) and **Parts in stock** (what you keep for each area). Put anything due on the quote in one click; print a **health report** for the customer |
| Insights | Jobs that have stalled and why, stock to reorder with suggested quantities, customers worth calling, and an optional Ask-anything panel |
| Reports | Revenue (before GST, with the GST collected on its own line) over 7 days, 30 days or 6 months, gross profit and margin, average ticket, quote approval rate, parts vs labour (with a line on what discounts and points took off, so it adds up to revenue), completed jobs and revenue per technician |
| Settings | Five tabs — General (light or dark theme for this device, following the system unless you pick one; workshop name and details, the wording on the quotation and health report, job and PO numbering, brand colour, currency, tax, the country code for phone numbers, discount cap, quote validity, customer points (off until you set points per check-in and the value of a point), **Clear test data** to start clean while keeping the setup, and Reset demo data; in a workshop of your own these read **Clear jobs and customers** and **Load the demo**), Users (staff and sign-in policy), Roles (what each role may do), Lists (services and labour prices, service schedule with where each item is on the car, the words for each area of the car in any language, inspection checklist, payment methods, part categories, adjustment reasons, customer tiers, follow-up reasons), Timing (follow-ups, stalled-job thresholds, stock planning and cover, when a part turns amber on the car view, when a mileage reading counts as old, who counts as a lapsed regular) |

## Signing in

Each user signs in with their own username and password. What you see depends on
that user's role. While the demo is loaded, its accounts are listed on the login
screen, and clicking one fills the form. Once a workshop of your own is created,
the login screen no longer lists them, hints at them or calls itself a demo; it
still says that the data is kept in this browser.

| Role | Username | Password |
|---|---|---|
| Owner | `alex.tan` | `owner123` |
| Manager | `joanne.lim` | `manager123` |
| Service advisor | `priya.nair` | `advisor123` |
| Technician | `marcus.lee` | `tech123` |
| Technician | `daniel.koh` | `tech123` |

**There is no sign-up, but there is setup.** Staff accounts are created for
people, not by them: the owner adds a user in **Settings → Users** and hands over
a username and temporary password.

A brand-new workshop starts from **Create your workshop** on the sign-in page.
Give it a name, create the owner's account, and choose whether to start with a
basic parts list. You get an empty shop — no jobs, no customers, no history. The
basic parts list has names, categories and reorder levels only: no prices, no
costs and no stock, so you set your own prices and count your stock in. Until a
part has a price it shows **No price yet**, and quoting it adds a line that needs
a price: the quote cannot be sent or approved, nor the customer pay, until
someone sets it. The jobs list says **Needs pricing** for it, and the printed
quotation shows **Price to follow** on that line and "1 item still to price" in
place of a total. A part with a price but no cost can be sold, with a warning
that the job's profit will not show until the part has a cost: its job says
**Profit not available yet**, and the dashboard, the analysis and Reports leave
it out of gross profit and margin and say how many jobs they left out (revenue
still counts it). Its suppliers come with their names only, no phone numbers. The services you
charge for keep their names but start with no price, like the parts: set each one in
**Settings → Lists**. Until then it shows **No price yet**, and quoting it adds a line that needs a price.
While any line needs a price, the job panel reads like the printed quote: what is **Priced so far**,
"Total: N items still to price" and "Profit not available yet: N lines still to price", never "Total $0".
With a tax rate set, net figures say "(before GST)" (the workshop's own tax name), and every margin is
over net. The profit change against the period before says **not comparable** when jobs were left out.
A workshop made this way is never treated as the demo, even if its owner picks a
demo username and password.

If the browser already holds a workshop (the demo once someone has signed in to
it, or one you created), the form says everything that will be deleted, for
example "306 jobs and 53 customers in this browser will be deleted. Everything
else in NEXAUTO goes with them: 5 staff accounts, the parts list (10 parts) and
its stock, 3 suppliers, 2 purchase orders, the stock history (354 entries) and all
its settings", and goes ahead only once you
type that workshop's name. If another tab creates or replaces a workshop while
the form is open, it stops and asks you to open it again. In a fresh browser there
is nothing to delete and no extra step. **Settings → Load the demo** in a workshop
of your own asks for its name the same way. If the browser's storage is full,
neither goes ahead: nothing is deleted and you are told why (the main copy,
`/uat/` and `/dev/` share one browser's storage). A second tab of the app reads
the browser again before anyone signs in, and follows another tab's saves, so it
never writes an old copy over a newer one; a job note, inspection note or question
you are typing keeps its words and cursor when that happens. Coming back to the
tab with the browser's Back button reads the browser again too. Sessions last
12 hours, and are kept after closing the tab only if you tick **Keep me signed
in**. Five wrong passwords lock that username for a minute.

## Roles

| Action | Owner | Manager | Advisor | Technician |
|---|---|---|---|---|
| Revenue, profit, margin | ✓ | ✓ | – | – |
| Selling prices | ✓ | ✓ | ✓ | – |
| Cost prices | ✓ | ✓ | – | – |
| Orders visible | All | All | All | Own jobs |
| Check in a vehicle | ✓ | ✓ | ✓ | ✓ |
| Add parts and work to a quote | ✓ | ✓ | ✓ | ✓ |
| Put a price on a line, discount, send quote | ✓ | ✓ | ✓ | – |
| Change a price on a job (the list keeps its price) | ✓ | ✓ | ✓ | ✓ (sees no prices, so no effect) |
| Record the customer's approve or decline | ✓ | ✓ | ✓ | – |
| Inspection, mark work done | ✓ | ✓ | ✓ | ✓ |
| Read and write job notes | ✓ | ✓ | ✓ | ✓ |
| Reassign job, edit mileage and complaint | ✓ | ✓ | ✓ | ✓ |
| Discount beyond the shop's cap (10% by default) | ✓ | ✓ | – | – |
| Take payment | ✓ | ✓ | ✓ | – |
| Purchase orders, receive stock | ✓ | ✓ | ✓ | – |
| Parts list and services list (new parts, list prices and costs) | ✓ | ✓ | – | – |
| Finish an inspection without a photo that can't be kept (reason recorded) | ✓ | ✓ | – | – |
| Manage users | ✓ | – | – | – |
| Edit the shop's lists and timings | ✓ | ✓ | – | – |
| Rename the workshop, sign-in policy, reset data | ✓ | – | – | – |
| Change the brand colour | ✓ | ✓ | – | – |
| Open the quotation document | ✓ | ✓ | ✓ | As a job sheet, no prices |

**This table is the default, not a rule.** An owner changes any of it in
**Settings → Roles** by ticking a box — want technicians to see prices, or
advisors to stop taking payment? Tick it and it applies immediately. The owner
row is fixed at everything so nobody can lock themselves out.

Full details: [docs/ROLES.md](docs/ROLES.md)

## Round 6 (2026-12-21)

- **Check in** is the one name for booking a car in (Home, Orders and the customer's own "Check in Tan's car"). The dialog opens on a search; the new-customer form opens only with **New customer**, so nobody is typed in twice.
- **Send quote** really sends it: **Send on WhatsApp** (a message with the job no. and the total, to the contact you pick) or **Print or save as PDF**, or **Mark as sent** for a quote given in person. The quote is valid for the set days from when it was sent; past that it shows **Expired on …** and approving it asks first. The buttons read **Customer approved** and **Customer declined**.
- **Receipt / Tax invoice** after payment: what was paid, how and when, the lines, discount, GST and total, with the workshop's details. Print it or send it on WhatsApp. A paid job's quotation no longer says "Valid until". (Since the round 6 fixes, "Tax invoice" needs the GST registration no.: see below.)
- **A part short of stock warns** when it is picked and on the quote line ("Only 0 in stock").
- **Reorder low stock** and **Draft purchase order** make one order per supplier. A part nobody has counted yet shows "Not counted yet", not "Reorder".
- Phone: fields are 16 px and 44 px tall (no iOS zoom), the tab bar is **Home, Orders, Customers, Stock, More**, the four quick actions come first on Home, and messages appear at the top and never block a button. **Back** closes the open dialog or job, then goes to the screen before, inside the app.
- **Labour** is spelled one way everywhere. Advisors reach **Stock → Add part** to add stock that came in.

## Round 6 fixes (2026-12-23)

- **GST registration no.** has its own box in **Settings → General → Money and quotes**. A tax rate above 0 is refused until it is filled in (only a GST-registered business may charge GST). The document is titled **Tax invoice** only when the bill has GST and a number; it prints "GST Reg. No.: …" under the workshop's address. A bill with GST but no number prints as a **Receipt** (or **Invoice** while money is owed), with a note on screen only; once the number is set, that bill prints as a **Tax invoice** with it (its figures never change). While GST is charged with no number, **Take payment** says so under Amount due (a warning only: the payment saves as usual). The old "Registration no." box is now **Business registration no. (UEN)** and prints as typed.
- **Customer address (optional)** in Add customer, Edit customer and check-in's new customer. It prints under the name on the receipt or invoice. A tax invoice over $1,000 including GST with no address shows a warning on screen (IRAS asks for the address on those).
- On a bill with GST the total reads **Total incl. GST**.
- **A bill keeps what was true when it was paid**: the rate, the tax name and the GST no. are saved with the payment, so renaming the tax or changing the number later leaves old invoices as they were. A bill paid while no number was set reads today's number.
- A quotation of a bill whose money has not arrived says **Invoiced <date>, not paid yet**, never "Paid".
- A paid job's lines can't be removed, even by a forced click.
- **Back** works on the first press after closing something with its own button (×, Cancel, Save, a tap outside). The **More** sheet closes on a tap outside it.
- A tab still open on an older version warns: **"An older version is open in another tab. Close it."**
- The owner switches the two tax invoice rules off in one place if they are not wanted later (`INVOICE_RULES` in `index.html`); nothing saved is lost.

## Work order process

```mermaid
flowchart TD
  A[Check in] --> B[Inspection]
  B --> C[Quotation]
  C --> D{Customer decides}
  D -- Declined --> X[Closed, follow-up in 14 days]
  D -- Approved --> E[Parts reserved]
  E --> F[In service]
  F --> W[Awaiting payment]
  W --> G[Payment and close]
  G --> H[Follow-ups created]
```

Full details: [docs/PROCESS.md](docs/PROCESS.md)

## Demo script (5 minutes)

1. Sign in as **alex.tan / owner123** (Owner), then open **Orders → WO-1047** (the BMW).
2. Start the inspection, mark all 10 items, and set one to **Problem**. Then finish the inspection.
3. In **Quote and items**, click **Add to quote** on the finding, add a part, then
   **+ Labour** and pick a service — it arrives already priced from your list. Click **Send quote**, then **Mark as sent** (or send it on WhatsApp).
4. Click **Customer approved**. Parts are now reserved (check **Stock**).
5. Add another part. It's flagged **Needs approval** and blocks payment until you approve it.
6. Mark the work done. The job moves to **Awaiting payment** — finished, waiting to be collected.
7. Take payment. Answer **Has the money arrived?** with **No** and the job still closes, but
   the amount is tracked as **Money owed** and kept out of revenue until you confirm it.
8. **Sign out**, then sign in as **priya.nair / advisor123** (Advisor). Profit is hidden and
   a discount is capped at whatever you set in Settings (10% to begin with).
9. Sign out and sign in as **marcus.lee / tech123** (Technician). You only see your own jobs,
   with no prices — but the labour you add still carries the shop's price.

### The car view (2 minutes)

1. Open **Orders → WO-1043**, go to **Inspection** and click **See it on the car**. The
   brakes are red and the tyres amber, because that is what the checklist says.
2. Turn the car by dragging, and switch **X-ray** to see the engine, battery, suspension and
   exhaust. Click the brakes: the camera goes to them and the list shows the finding and
   what is on the quote for it.
3. Open **Customers**, pick anyone, and click the car icon beside a car. It opens on
   **Service life**: every maintenance item, most urgent first, each bar the share of the
   shop's interval used since it was last done. Pick **Brake pads** and the calipers light up
   at each wheel while the camera goes to the front one.
4. Click **Car details** to take a photo of the car. The paint colour is picked from the
   photo for you to check.
5. Back on the **Dashboard**, scroll to **How the workshop is doing** and switch between
   7 days and 6 months. Sign in as Marcus (technician) to see the same page cut to his own jobs.

## Project structure

```
index.html            The whole app: HTML, CSS and JavaScript in one file
docs/
  DATA_MODEL.md       Tables, fields, relationships and data rules
  PROCESS.md          Work order lifecycle, stage gates, stock flow, follow-ups
  ROLES.md            The permission matrix, and how an owner changes it
  ARCHITECTURE.md     Current demo design and production target
  SECURITY.md         Security review of the demo, with severities
  SUPABASE_PLAN.md    Migration plan: schema, RLS policies, auth, phases
  RELEASES.md         Development, UAT and production: branches, approval, one-time GitHub settings
  SCALE.md            Big companies and many users: load balancing, pooling, replicas,
                      what happens when the database or the network fails, measured limits
  TEST_REPORT.md      Results of the 1241 automated checks
.github/workflows/
  deploy.yml          Tests, then publishes dev and UAT at once and production after approval
  tests.yml           Tests every pull request into uat or main
supabase/
  migrations/         The live database: tables, security rules, defaults, photo storage
  tests/isolation.sql 107 checks that no company can see, change or mix another's data
  run.js              Applies and checks it against the Workshop project
tests/
  suite.js            Automated end-to-end test suite
package.json          Test script
```

## Run the tests

```bash
npm install
npm test
```

The suite loads `index.html` in a simulated browser, signs in through the real login form, and clicks through every process as each role. It ends with `TOTAL: 1241 passed, 0 failed`. It runs in three parts, each in a fresh process, because one process holding every simulated window runs out of memory; `SHARD=2/3 node tests/suite.js` runs one part on its own.

## Making it your own

Nothing about the workshop is baked into the code. An owner or manager can change
all of this in **Settings**, and it takes effect immediately:

| Tab | What you control | Who |
|---|---|---|
| General | The workshop's name, its address, phone and business registration no. (UEN) (all printed on the quotation), the brand colour, and the money rules — currency, tax and the GST registration no. (needed before any tax is charged), the country code phone numbers are matched with (+65 unless changed), how much an advisor may discount without asking, and how long a quote stays valid | Owner, except the money rules which a manager may set too |
| Users | Who works here, their role and credentials; and how long a session lasts before it expires | Owner |
| Roles | What each role is allowed to do, as a tick-box matrix | Owner |
| Lists | **Services and labour prices**, plus the inspection checklist, payment methods, part categories, stock adjustment reasons and customer tiers | Owner or manager |
| Timing | When follow-ups are due, how many days a job can sit before it is flagged amber then red, and the window the reorder suggestions are calculated over | Owner or manager |

Suppliers are maintained in **Stock → Suppliers**, behind their own
permission. Everyone can read the list; only the roles you allow can change it.

Two rules make this safe to change while the shop is running:

- **Jobs copy what they need when they are created.** A job takes the inspection
  checklist at check-in, and a quoted line copies the service's name and price
  when it is added. Editing a list or repricing a service never rewrites work
  already under way.
- **Tax is off until you turn it on.** The rate defaults to zero, and at zero
  there is no tax line anywhere. Above zero it is worked out on the discounted
  amount and shown separately to the customer. Profit and margin are always
  calculated *before* tax, because the tax was never the shop's money. A rate
  above zero needs the GST registration no. first.

## Ask-anything panel (optional)

**Insights** works with no setup: stalled jobs, reorder quantities and customer
analysis are all computed by the app from its own records. No key, no network, no
cost.

If you also want to ask questions in your own words, connect an Anthropic API key
under **Insights → Connect a key**. It is stored in that browser only and billed
to you. What gets sent is scoped to your role — a technician's request carries
only their own jobs and no money fields at all. Don't use a shared production key;
see [docs/SECURITY.md](docs/SECURITY.md) M5.

## Change the brand colour

Use **Settings → App colour** in the app, or change the default in `index.html`:

```css
--green:#0E7C3A;
```

Every other shade (hover states, light tints, dark mode) is calculated from this one value.

## Known limits of the demo

The short version: **the login screen is a UI, not a security control.** Data,
permission rules and the password check all live in the visitor's browser, which
the visitor controls. Specifically:

- **Permissions run in the browser only.** Hidden prices are hidden with CSS, so
  they are still present in the page and readable in devtools by any role. This
  is verified, not theoretical — see [docs/SECURITY.md](docs/SECURITY.md).
- **Sign-in can be bypassed** by anyone willing to edit browser storage, and the
  password digest is a demo placeholder, not a password hash.
- **Data lives in the browser**, so nothing is shared between devices or staff.
- **Photos stay on the device that took them** (in the browser's own photo store) until the online database is connected. Clearing the browser's data or losing the device loses them, and another device doesn't see them.
- **No deposits or partial payments yet.** A paid job prints a receipt (a tax invoice when GST is charged and the GST registration no. is set) numbered with its job no.
- **The 3D car is one model for every car.** It is drawn in the customer's paint colour,
  with their plate, and shows where each maintained part sits. Turning one photo into a true
  model of a specific car needs a server-side AI service, which a static page cannot hold.
- **The paint colour picked from a photo is a suggestion.** Light and background can fool
  it, so it is shown for the user to confirm.
- **The 6 months of history is generated, not real** — it is built from a fixed seed so every visitor sees the same workshop. It is internally consistent (payments match totals, stock movements match jobs), but it describes no actual business.

Everything in that list is fixed by moving the data and the rules to a server.
[docs/SUPABASE_PLAN.md](docs/SUPABASE_PLAN.md) is the plan for doing that.

**Known bugs, not fixed yet** (found on 2026-12-05): "Create your workshop" on
the sign-in page asks for the current workshop's name before it replaces the data
(since 2026-12-16), but still needs no sign-in, and that name is shown on the same
page; changing the tax rate changes quotes already sent and bills paid before round 5 (bills paid since keep the rate they were charged at); the discount cap can be beaten by removing a line after discounting; a job
cannot be cancelled; some Settings actions don't re-check the permission (see
[docs/ROLES.md](docs/ROLES.md)). The full list of 18, with the questions for the
owner, is in
[docs/team/reviews/2026-12-05-onboarding.md](docs/team/reviews/2026-12-05-onboarding.md).

## Roadmap

1. **Phase 0, now:** SRI hashes on CDN scripts (done), every company-specific value in settings (done), a CSP, the demo credentials shown for the demo company only (done), and every write routed through one data layer
2. Supabase backend for many companies, each separate with its own staff, settings and data: schema, Row Level Security from each company's own permission matrix, real auth ([plan](docs/SUPABASE_PLAN.md))
3. Atomic stock and payment operations, plus an append-only audit log
4. Billing: invoice numbers, GST, deposits, partial payments, PDF invoices
5. Customer quote approval link over WhatsApp or SMS
6. Inspection photos, and automatic follow-up reminders


