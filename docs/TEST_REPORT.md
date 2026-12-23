# Test report

**Result: 1241 of 1241 checks passed.**

The suite (`tests/suite.js`) loads `index.html` in a simulated browser, signs in through the real login form, clicks through each process as each role, and checks both what's on screen and the saved data. Run it with `npm install && npm test`.

## Summary

| Area | Checks | Passed |
|---|---|---|
| Check-in | 12 | 12 |
| Inspection | 9 | 9 |
| Quotation | 14 | 14 |
| Approval and stock | 8 | 8 |
| Service and payment | 12 | 12 |
| Inventory | 12 | 12 |
| Customers and follow-ups | 10 | 10 |
| Roles and permissions | 20 | 20 |
| User management | 12 | 12 |
| Settings and saving | 6 | 6 |
| Login | 17 | 17 |
| Sign-in as each role | 8 | 8 |
| Sessions and sign-out | 12 | 12 |
| Credential management | 12 | 12 |
| Historical data | 19 | 19 |
| Reports | 15 | 15 |
| Reports by role | 5 | 5 |
| Orders list with history | 14 | 14 |
| Technician check-in | 13 | 13 |
| Job notes | 16 | 16 |
| Part photos | 10 | 10 |
| Edit job details | 16 | 16 |
| Jobs completed per technician | 9 | 9 |
| Job ageing and reminders | 12 | 12 |
| Reorder suggestions | 10 | 10 |
| Editable lists | 18 | 18 |
| AI panel | 11 | 11 |
| Quote stage messaging | 7 | 7 |
| Technician line items | 18 | 18 |
| Workshop name | 11 | 11 |
| Purchase order list | 9 | 9 |
| Quotation preview | 19 | 19 |
| Shop-configurable settings | 19 | 19 |
| Locked settings | 9 | 9 |
| Role permissions | 26 | 26 |
| Findings linked to quote lines | 7 | 7 |
| First-run workshop setup | 19 | 19 |
| Settings gating | 7 | 7 |
| Awaiting payment stage | 10 | 10 |
| Money that arrives later | 16 | 16 |
| Owed jobs in the orders list | 12 | 12 |
| Process bar when money is owed | 10 | 10 |
| Money owed in the pipeline | 10 | 10 |
| Supplier management | 25 | 25 |
| Service price list | 23 | 23 |
| Money rules the shop sets | 18 | 18 |
| Workshop details on the paperwork | 10 | 10 |
| Car view | 28 | 28 |
| Service life | 32 | 32 |
| The customer's car | 16 | 16 |
| Shop settings, not fixed values | 12 | 12 |
| Researched defaults and logic fixes | 23 | 23 |
| Each car in its own colour | 4 | 4 |
| Service life, item by item | 13 | 13 |
| The shop's own wording, numbers and follow-ups | 16 | 16 |
| Dashboard analysis | 22 | 22 |
| Light and dark | 9 | 9 |
| Dev, UAT and production | 8 | 8 |
| The dashboard hero | 11 | 11 |
| Clearing test data | 10 | 10 |
| Plates already registered | 8 | 8 |
| Phone numbers by their digits | 9 | 9 |
| Create your workshop asks first | 11 | 11 |
| Sign-in page of a real workshop | 7 | 7 |
| A real workshop is not the demo | 12 | 12 |
| A created workshop is never the demo | 6 | 6 |
| Create your workshop reads the browser again | 5 | 5 |
| The wipe warning names everything | 5 | 5 |
| A stale tab does not save over another tab | 8 | 8 |
| No silent success when storage is full | 7 | 7 |
| A basic parts list has no made-up prices | 15 | 15 |
| Phone numbers with or without the country code | 12 | 12 |
| Profit only where every part has a cost | 11 | 11 |
| A quote with lines still to price | 9 | 9 |
| A price without a cost warns | 7 | 7 |
| Typing survives another tab's save | 8 | 8 |
| No "done" when nothing was saved | 12 | 12 |
| Search, country code and Add part wording | 7 | 7 |
| Totals with lines to price, and like-for-like profit | 16 | 16 |
| New workshop services start with no price | 13 | 13 |
| Round 5: a v8 workshop upgrades to v9 in place | 21 | 21 |
| Round 5: Add part and Add labor: price, remarks, Others | 19 | 19 |
| Round 5: Add customer: company, phones, chassis no. | 12 | 12 |
| Round 5: points | 12 | 12 |
| Round 5: check in: search the customer, take photos | 13 | 13 |
| Round 5: inspection photos, and no change once finished | 11 | 11 |
| Round 5: Add part from the list, two suppliers, IO number | 10 | 10 |
| Round 5: revenue before GST, GST on its own | 5 | 5 |
| Round 6: the toast never takes a tap; one purchase order per supplier | 9 | 9 |
| Round 6: phone fields, check-in, one name each, Labour | 10 | 10 |
| Round 6: Send quote on WhatsApp or print, marked sent | 8 | 8 |
| Round 6: receipt or tax invoice after payment | 8 | 8 |
| Round 6: part short of stock warns; new workshop wording | 5 | 5 |
| Round 6: several contacts per customer; v9 upgrades to v10 | 20 | 20 |
| Round 6: QA shoulds and nice items, tab bar, labels | 23 | 23 |
| Round 6 fixes: quotation of an unpaid bill, GST no., address, Total incl. GST, what a bill keeps, paid lines, Back, old tab, nits, GST no. ruling | 46 | 46 |

## GST no. ruling (Accountant, 23 December)

A bill paid while no GST registration no. was set (stored `gstNo` `""`) prints as a receipt
or invoice with the note, and as a tax invoice with the number once it is set; its rows stay
the same ($100, GST 9% $9, Total incl. GST $109) and nothing is written back. Take payment
warns while GST is charged with no number ("an invoice" when the money has not arrived), and
says nothing with a number, at rate 0, or with the rule switched off; the payment it saves is
the same as one taken with the number, bar the number. One check replaced by five; 1241 in
all. On the build before (3c23780c) 4 of them fail and the "no warning" check passes (what
must not move); log in `.claude/team/qa/fail-before/round6-gstno/`.

## Round 6 fixes (code review, money check and owner answers of 23 December)

46 new checks (4 in section 94, 42 in section 96); 1237 in all. On the round-6 build before
the fixes (7f3ef160) 34 of them fail and 12 pass (what must not move: a settled bill's
quotation says Paid, rate 0 needs no number, a paid job draws no bin, the bin still works on an
open quote, removing or putting back the old copy is not a warning, a More item still opens its
page, Back with nothing closed by hand, and the v9 copy, a failed removal and check-in's
"press again" from the reviewer's probes). Three existing checks changed on purpose and fail
on 7f3ef160: "upgrading twice changes nothing" now also saves again and needs every customer's
`address`; the two receipt checks read "Total incl. GST". In all, 37 of 1237 fail on
7f3ef160; log in `.claude/team/qa/fail-before/round6-fixes/`.

Section 96 checks Back with the browser's own history: `history.back()` and the real
popstate, waited for (no fixed waits), never a made-up event. These checks run one at a
time after the others, before the report. Three check names that had come to prove less than
they said now check what they say (a phone already on file warns and saves nothing yet; the
Add part button is shown).

Existing checks changed on purpose: the checks that set a tax rate through Money and quotes
also fill in a GST registration no. (the build refuses a rate above 0 without one).



79 new checks in sections 89 to 95; 1191 in all. On the round-5 build (ad99e12d) 68 of
them fail and 11 pass (what must not move: a plain New PO, the 10 service names, a v9
workshop's items and stock, the same number twice on one customer, an approval answered
"Yes"); log in `.claude/team/qa/fail-before/round6/`. A real v9 save made by the round-5
build through its own forms (`tests/fixtures/v9-ad99e12d.json`: a person with one number, a
company with a contact person and two numbers) opens on v10 with the same items, payments and
stock, and its v9 copy is left byte for byte. One headless Chrome checked the toast over a
dialog's Cancel and Add to quote by a real hit test at 360, 390 and 1366 (blocked at 360 and 390
on ad99e12d, clear now), 16 px / 44 px fields, the 5-tab bar and More, no sideways scroll at
360 (including a job open over Orders), Send quote and the receipt at 390 and 1366.

Existing checks changed only where the round changes behaviour: Send quote now opens a choice
(the tests take Mark as sent), check-in opens on search (the tests tap New customer), a number
on another customer warns instead of refusing, `contacts` instead of `phones`/`contact`, the
v10 key, "Labour", Home/Stock, the phone tab bar of 5, advisors reaching Add part, and the
Create form's wording.

## Round 5 (owner's list of 18 December)

103 new checks in sections 81 to 88; 1112 in all (11 added after review: storage full with the old copy, its guarded removal, a v9 copy that cannot be read, the test photo store, old bills keeping their tax rate, and a failed removal that keeps the last good save; each fails on the build before its fix). On the round 4 build
(acf8afc3) 80 of them fail and 12 pass (what must not move: the demo with tax 0, Good items
needing no photo, a v8 workshop's items, stock and totals). A v8 workshop saved by acf8afc3
through its own forms (tests/fixtures/v8-acf8afc3.json, tax 9%) opens on v9 with the same items,
payments, stock and totals, and its v8 copy is left byte for byte. Photos use a stand-in store
in the test browser (it has no IndexedDB or camera); the real store was checked once in headless
Chrome. Existing checks changed only where the round changes behaviour: a photo before
finishing an inspection with a Problem item, the phones list, the v9 key, "Others (not in the
list)", and revenue before GST.

## Money follow-up, fourth pass

29 new checks in sections 79 and 80; 1009 in all. Run on the round 3 build (index.html sha1
74ad342c), 22 of them fail; the other 7 confirm what must not move (a priced job's panel, a
like-for-like profit change, no "(before ...)" with tax off, the demo's service prices, a
service priced in Settings first). Covered: the job panel while a line needs a price (F1),
"not comparable" profit changes (F2), no profit line under "Not available yet" (F3), margins over
net with "(before GST)" (F4 and the nit), and a new workshop's services with no price.

## Money and review follow-up (v0.31.4, third pass)

54 new checks in sections 73 to 78; 980 in all. Run on the round 2 build
(index.html sha1 6fa42c46), 36 of them fail, and so does the changed check in
section 72; the other 18 confirm what already worked and must keep working (a
job whose parts all have a cost reads as before, labour at cost 0 holds nothing
back, the demo has no line without a cost, a fully priced quote prints as
before, someone who cannot see costs is told nothing about them). Logs in
`qa/fail-before/money-and-tabs/`.

The Accountant's rule, used everywhere: a part line has no cost when its cost is
not above 0.

- **Profit only where every part has a cost (73).** A job with such a line says
  "Profit not available yet: 1 part line has no cost", and the line says "no
  cost yet". Today's gross profit on the dashboard, the analysis tile and
  Reports leave that job out: "$26, Margin 43% · 1 job left out: a part has no
  cost yet", each margin over the jobs left in; with none left in, "Not
  available yet". The profit line under the tile leaves the same jobs out; the
  revenue line keeps them. Revenue still counts every paid job. Where the money comes
  from shows takings from all jobs and margins only from costed ones, and says
  how many it left out. The demo has no part or labour line without a cost, so
  none of its figures move.
- **A quote with lines still to price (74).** The printed quotation shows "Price
  to follow" on an unpriced line, "Priced so far" for the rest and "1 item still
  to price" in place of a total; never $0. The jobs list says "Needs pricing".
  Approving the quote is refused, even by a forced click, the same way as
  approving extra work. The assistant gets `null` for an unfinished quote total
  or parts cost, with `linesStillToPrice` and `partLinesWithoutCost`.
- **A price without a cost warns (75).** Adjust, Add part and adding such a part
  to a job save it, with one line saying the job's profit will not show until
  the part has a cost. Without the cost permission, no such line.
- **Typing survives another tab's save (76).** When another tab saves, a job
  note, an inspection note or a question being typed keeps its words, cursor and
  focus through the re-draw. If its job went in the other tab, it says the text
  has gone with it. Nothing new stored, no re-draw. Coming back from the
  back-forward cache reads the browser again; an ordinary page show does not.
- **No "done" when nothing was saved (77).** With the browser full, the storage
  message stays: no "Colour updated", "added", "placed with", "Test data
  cleared", "Roles reset", "Added", "Renamed to", "checked in as" or "Welcome
  back". A short message stays 2.6 s as before; a long one 60 ms a character,
  up to 10 s.
- **Search, country code and Add part wording (78).** A search typed with +65 or
  0065 matches only numbers that start with what follows the code. A country
  code starting with 0 is refused. Extra work with no price says the customer
  cannot approve it yet, and adding more of an unpriced part says it still needs
  a price.

One older check was updated on purpose: section 72's refusal now reads "The
country code is 1 to 4 digits, not starting with 0, such as +65."

Layout checked again in headless Chrome at 360, 390 and 1440, now also on the
printed quotation with a line still to price, in a new workshop: 219 screens,
each exactly as wide as the screen, the bottom bar on screen and answering, the
DEV badge covering nothing. "Price to follow" ends inside the table at every
width (right edge 326 of 326 at 360, 356 of 356 at 390, 1062 of 1062 at 1440).

## Review follow-up (v0.31.4, second pass)

58 new checks in sections 66 to 72; 926 in all. Run on the build the Code
Reviewer looked at (index.html sha1 1b3755c8), 45 of them fail; the other 13
confirm what already worked and must keep working (the owner can still sign in
with any username, a changed copy of the same workshop is not refused, a local
number that starts with 65 keeps its digits, the demo keeps every price). Logs in
`qa/fail-before/reviewer-followup/`.

- **A created workshop is never the demo (66).** Create your workshop marks the
  workshop (`settings.ownShop`). Even with the demo's own username and password,
  the sign-in page shows no demo card, hint or "Demo only", Settings speaks of
  **Workshop data**, and Load the demo asks for the name. Data version 8 and its
  storage key are unchanged.
- **Create your workshop reads the browser again (67).** If another tab saved
  the demo or created a workshop while the box was open, sending it stops with
  "This browser now holds Other Tab Motors. Close this box and open it again."
  and nothing is replaced. Opened again, it warns about that workshop and needs
  its name. The same workshop, changed meanwhile, goes ahead.
- **The wipe warning names everything (68).** "306 jobs and 53 customers in this
  browser will be deleted. Everything else in NEXAUTO goes with them: 5 staff
  accounts (1 inactive), the parts list (10 parts) and its stock, 3 suppliers,
  2 purchase orders, the stock history (354 entries) and all its settings." No
  possessive, so no "Motors’s".
- **A stale tab does not save over another tab (69).** A tab reads the browser
  again before a sign-in, so a tab opened before a workshop was created signs in
  to it, and the demo's sign-in is refused there. When another tab saves, this
  tab takes what it saved: on the sign-in page the name and accounts follow;
  signed in to a workshop that has gone, it signs out; in the same workshop the
  other tab's customer shows and survives this tab's next save, and an open form
  is closed with a message rather than saved against the old copy.
- **No silent success when storage is full (70).** Create your workshop, Load
  the demo and Reset demo data stop with "Browser storage is full, so the
  workshop was not created and nothing was deleted. The other copies of this app
  in this browser (/uat/ and /dev/) share the same space." (the copies named are
  the other two, wherever it runs). Nobody is signed in, no welcome, and the old
  workshop stays. Photos are mentioned only when the workshop has one.
- **A basic parts list has no made-up prices (71).** A new workshop's parts keep
  the demo's names, categories and reorder levels, with no cost, price or stock.
  The parts list, the car view and the part picker say "No price yet"; quoting
  one adds a line that needs a price, so the quote cannot be sent nor the
  customer pay until it is set (Set price says what a missing cost does to the
  reports). A purchase order for them says "No cost yet". The form says "Start
  with a basic parts list (names only; you add your prices and count your
  stock)". An empty parts list says why instead of failing on Add part or New PO.
  The demo is unchanged.
- **Phone numbers with or without the country code (72).** Settings, Money and
  quotes holds the workshop's country code, +65 unless changed. "+65 9123 4567",
  "6591234567" and "0065 9123 4567" are the customer on file as 9123 4567, for
  both the duplicate check and search; "6512 3456" keeps its digits. A search
  matches by digits only when it is mostly digits and has at least five of them,
  so "+65", "(9", "1.5" and "2020" match as text only. With +60, "+60 12 345
  6789" and "012 345 6789" are one number.

Five older checks were updated on purpose. Four in sections 63 and 65 follow the
new wording (the wipe warning and the storage-full message); what they check is
unchanged. In section 37, "The sample parts come in at zero stock" also required
every part to carry a price; it now reads "The basic parts come in at zero stock,
with no prices" and requires price and cost 0, which is the point of section 71.

Layout checked again in headless Chrome at 360, 390 and 1440, as before, now also
on the parts reading of the car view and the Money and quotes form, in the demo
and in a new workshop with the basic parts list: 210 screens, each exactly as
wide as the screen, the bottom bar on screen and answering, the DEV badge
covering nothing. Beside a part on the car view, "No price yet" takes two short
lines, so it is no wider than a price.

## Login and new customer fixes (v0.31.4)

47 new checks in sections 61 to 65; 868 in all at the time. Run on the previous build (dev
a67486e), 29 of them fail; the other 18 confirm what already worked and must keep
working (a new plate is accepted, a fresh browser has no extra step, a new user
can go all the way, the demo keeps its words).

- **Plates already registered (61).** Add customer, Add vehicle and New order
  refuse a plate already on file with the same words, "Plate SGP 4021 A is
  already registered to Tan Wei Ling.", whatever its case and spacing
  ("sgp4021a"). Nothing is saved.
- **Phone numbers by their digits (62).** "9123 4567", "91234567" and
  "9123-4567" are one number: Add customer and New order refuse a second
  customer with it. A number is saved and shown as typed. Customers search finds
  a number typed with or without spaces or dashes, and a plate typed without
  spaces; a search with no digits ("Tan") lists only matching customers.
- **Create your workshop asks first (63).** Nothing is saved before someone
  signs in, so in a fresh browser there is no extra step. Once the browser holds
  the demo or a workshop, the form says what will be deleted ("306 jobs and 53
  customers in this browser will be deleted", then everything else; see section
  68) and goes ahead only when that workshop's name is typed; without it,
  or with a wrong name, it says "Type the current workshop's name, NEXAUTO, to
  confirm. Nothing has been deleted." A new user goes all the way: creates the
  workshop, adds staff, a staff member signs in, adds a customer, checks in a car
  (WO-1001), and a reload keeps it all.
- **Sign-in page of a real workshop (64).** Once a workshop of your own is
  here, there is no Demo accounts card (not even an empty one), no "alex.tan"
  hint, and no "Demo only"; the line that data is stored in this browser stays.
  A demo account whose password was changed is no longer listed.
- **A real workshop is not the demo (65).** Settings shows **Workshop data**,
  **Clear jobs and customers** and **Load the demo**; Load the demo asks for the
  workshop's name, says what will be deleted, and ends at the sign-in page with
  the demo accounts. The starter suppliers keep their names but carry no phone
  numbers. A full browser storage no longer tells a real workshop to reset the
  demo. The demo keeps all of today's words.

Two older checks now sign in first, because the page no longer writes the demo
to storage before anyone signs in: "Passwords are not stored in readable form"
(section 11) and "Each copy keeps its own data" (section 58). What they check is
unchanged.

Not measurable in the simulated browser, so checked in headless Chrome at 360,
390 and 1440 (phone mode with touch at 360 and 390), as owner and manager, in the
demo and in a new empty workshop: on every page the page is exactly as wide as
the screen and the bottom menu bar is on screen and answers a tap, and the DEV
badge covers no tab, title or field.

## Clear test data (v0.31.3)

10 new checks; 821 in all at the time.

**Settings → General → Demo and test data → Clear test data** empties what
testing creates — jobs, customers and their cars, follow-ups, purchase orders and
stock history — and keeps how the workshop is set up: staff, settings, labour
prices, the service schedule, the parts list and suppliers. Stock goes to zero
with nothing held, and job and PO numbers start again at WO-1001 and PO-101. It
asks first, only the owner can use it, and in development or UAT it clears only
that copy. **Reset demo data** still brings back the sample workshop.

## Smooth with real data: the speed pass (v0.31.2)

Timed in a real (headless) Chrome with the demo data and with ten times as much,
old and new side by side. Main-thread work for each action, in milliseconds:

| Action | Before | After |
|---|---|---|
| Open Car view | 2,940 | **3** (the car appears a moment later) |
| Switch to a car of another colour | 1,458 | **3** |
| Save a new paint colour (with the next frame drawn) | 1,791 | **108** |
| Pick an area of the car (with the next frame drawn) | 843 | **221** |
| Dashboard, 10× data | 84 | **28** |

- **The car is built once and repainted.** A new colour, or another car, used to
  rebuild the whole model; now it changes the one paint material the body,
  glasshouse and mirrors share, and swaps the plate (`car3Repaint()`).
- **Picking an area no longer recompiles every part.** Dimming switched each
  material between solid and see-through, which makes the graphics card
  recompile it; in x-ray they now stay see-through and only their opacity moves.
- **Pages show first, the 3D car follows.** Car view and the dashboard paint at
  once and build the car straight after, behind "Loading the 3D car…".
- **The dashboard reads the jobs once.** The chart drops each job into its period
  (`dashSeries()`), and the cars-due scan files jobs by car once, instead of one
  pass per period and one per car.

The software-GPU browser used for timing exaggerates drawing costs; a phone or
laptop with a graphics chip draws each frame far faster.

## Every label readable on a phone, and a light studio (v0.31.1)

Every page checked at phone width (390 px) in light and dark, in a real browser.

- **Small text is darker in light and lighter in dark**, so secondary labels
  clear the 4.5:1 contrast line; the dark hero's faint labels were lifted too.
- **Tables become cards on a phone**: each row a card with the name across the
  top and its figures labelled beneath, two or three to a line. Inventory had
  been squeezing part names to one word a line and pushing columns off screen.
  Each cell is labelled from its column by `labelTables()` after every render.
- **Search boxes take their own row on a phone**, so their hint shows whole.
- **Job rows break between facts**, never inside a name or "1 issue".
- **The hero follows the theme**: a pale grey studio in light, dark in dark.
- The car's caption in the hero wraps on a phone instead of cutting the model
  short; the demo sign-in names and the workshop's paperwork wording are larger.
- **The suite runs in three parts.** One process holding all ~800 simulated
  windows ran out of its 8 GB of memory at section 56. `npm test` now runs
  `tests/run.js`, which runs every third section in each of three fresh
  processes and adds them up: the same 811 checks, in 2.5 minutes instead of 3.

## A studio look, and the car up front (v0.31.0)

11 new checks; 811 in all.

- **The dashboard opens on a dark studio** with the car that has waited longest
  in its step, drawn by the same 3D model as Car view in its own paint and
  plate, swaying slowly around a three-quarter view. Around it: an **On track**
  gauge (the share of open jobs still moving), how many are stalled, waiting on
  the customer and ready to collect, and every car in the workshop with the step
  it is on. A technician sees only their own jobs.
- **Glass panels, large light numbers and pill buttons** across the app, and on a
  screen 1100px or wider the navigation becomes a row of pills across the top.
  Light and dark both follow the device; the hero stays a dark studio in either.
- The 3D engine is fetched for the hero only on a wide screen that is not saving
  data, once for whichever page asks first, and the hero draws only while the
  dashboard is on screen.

### What the checks caught

- The hero's section was first named `hero`, the class the "Revenue today" tile
  already carried, so the tile took the hero's grid and its figures overlapped.
  It is `dash-hero` now.
- Five car view checks clicked "the first Car view button on the page" after
  opening a job; the hero now has one too, so they opened the wrong job. They
  click the button inside the open job now.

## Development, UAT and production, and the database (v0.30.0)

8 new checks; 800 in all. Separately, 107 database checks in
`supabase/tests/isolation.sql`, run against the Supabase project **Workshop**.

- **Three copies of the app** on one address: production at the root, UAT under
  `/uat/`, development under `/dev/` ([RELEASES.md](RELEASES.md)). Because they
  share one browser storage, each copy keeps its data, its sign-in and its
  sign-in lockouts under its own names, and development and UAT show a badge
  and a tab label on every screen, sign-in included. The checks prove a change
  in UAT leaves production's data alone, and signing in to one copy does not
  sign you in to another.
- **GitHub workflows**: every push is tested before anything is published, and
  production waits for an approval; an approved commit is the only thing the
  live site can show.
- **The database** is built in Supabase with no company data in it. Its own
  isolation suite makes two companies and a technician and tries every way of
  seeing, changing or mixing the other company's rows; 107 of 107 passed in a
  rolled-back trial and again against the live schema.

### What the checks caught

- The first two database trial runs stopped on the suite's own fixtures: the
  cars it used to test "a job cannot use another company's car" already had an
  open job, so a different rule refused them first. Each test now uses a car
  with no job, so only the rule under test can stop it.
- Two of the new app checks signed in under production's sign-in name and so
  found the development copy signed out, which is the separation working; they
  now sign in under the copy's own name.

## Light and dark on each device, and a scale review (v0.29.1)

9 new checks; 792 in all.

- **The theme follows the device** (light by day, dark by night if the phone
  does) until somebody picks Light or Dark in Settings → General → Theme. The
  choice belongs to that device and every role has it; it is set before the
  page paints, so it never flashes. Date pickers, dropdowns and scroll bars now
  turn dark with the page, the phone's browser bar matches, and the dashboard,
  Reports' charts and the 3D car redraw in the new colours when the system
  switches.
- **Scale review**, written up in [SCALE.md](SCALE.md). Measured with the demo's
  data multiplied: views stay fast to about 3,000 jobs, and browser storage
  fills at about 3,000–4,000 jobs, after which the app warns and later changes
  are lost on reload. That is the demo's hard limit and one more reason for the
  server design, which now says to load a page of history at a time and to work
  the dashboard's figures out on the server.

## Data the shop decides, service life by part, and a dashboard that analyses (v0.29.0)

53 new checks; 783 in all. The rule behind this release: anything a workshop
would decide for itself is its data, edited in Settings, with the old value as
the default.

- **One car model for every car.** Body shapes are gone, along with the guess
  from the model name. A car is told apart by its paint (named, "Red"), plate
  and photo. A shape saved by an older version is dropped when the car is next
  saved.
- **Service life lists the items themselves**, most urgent first, each saying
  where it is on the car. Picking one lights that exact part — the calipers for
  brake pads, the sump, filter and filler cap for oil — and turns the camera to
  it; tapping a part on the car opens its item. Which part an item is, is the
  shop's choice in its schedule entry.
- **The words for each area of the car** are plain word lists in Settings →
  Lists, in any language, instead of regular expressions in code. The longest
  matching phrase wins, so "brake light" is a lamp.
- **Numbering** (prefix and next number for jobs and purchase orders), **the
  quotation's terms** and **the health report's note** are the owner's to set.
  A number already used is skipped, never issued twice.
- **Follow-ups can be added by hand** from the customer's page, from the shop's
  own list of reasons or in any words.
- **Money shows cents when there are cents**, such as a total with tax; whole
  amounts stay whole.
- **The dashboard analyses**: for 7 days, 30 days, 90 days or 6 months, each
  headline figure against the period before with a trend line, a chart with its
  figures as a table, the job flow, where the money comes from, the team,
  customer cars due for service with the ones to call first, new and returning
  customers, and the busiest days. Every role gets it, cut to what that role may
  see. The checks recompute each figure from the saved jobs and compare.

### What the checks caught

- The 6-month comparison ran into the time before the records began and showed
  revenue up 707%. The period before now only counts when the records reach
  back that far; otherwise the figure says there is nothing to compare.
- Gross profit on Reports was revenue less cost, so with tax switched on the
  tax counted as profit. It is now the jobs' profit, before tax, as on the
  dashboard.
- A blank note left an empty ruled box at the foot of the health report.
- Count charts drew a 2.5 tick; they now use whole numbers.
- In the 3D view, a neutral highlight turned a tyre white and the camera framed
  a single caliper too tightly; picked parts now take red, amber or selection
  blue, at the area's own framing a little wider.

## Researched defaults, logic that holds, and a car that looks like one (v0.28.0)

Every point of the car view was checked against published guidance and against
the app's own rules. 27 new checks; 730 in all.

Every demo car now has a paint colour, so two cars of the same body shape are
told apart at a glance. The eight cars on live jobs have fixed colours; the 46
in the history take one from their plate, weighted the way cars on the road are,
which leaves every other part of the generated history exactly as it was.

- **The schedule follows research for hot, stop-start driving**, with sources in
  [PROCESS.md](PROCESS.md) §3c: oil at 10,000 km or 6 months, cabin filter and
  alignment at 10,000 km, battery at 2 years, wipers at 6 months, timing belt by
  5 years. Pads, tyres, shocks, wipers and batteries are replaced on condition,
  so past their usual life they say "check it", not "overdue".
- **Area words**: a check-engine light is the engine, an ABS warning the brakes,
  an oil leak the engine, the fuel tank the underbody, a gearbox the engine. A
  bare "leak" no longer files everything under the underbody.
- **Service life** estimates today's mileage from the car's own pace, forecasts
  when each distance item falls due, and shows what the last inspection of each
  area found. The bars stay on recorded facts.
- **The demo history** now gains mileage at 25–70 km a day between visits; it
  used to add 3,000–11,000 km per visit even days apart.
- **From the car view**, due work and unquoted findings go on the quote in one
  click, and a health report prints the car's state without prices.
- **Three behaviour bugs, fixed**: unpriced extra work could be approved and paid
  at zero; seeing cost prices silently lifted the discount cap, which is now its
  own permission; approving extra work ignored the approve permission.

### The model

Checked in a headless Chrome on every body shape. Door shut lines and a boot lid
are cut into the panels; the underside and wheel wells are dark; door handles, a
chrome window line, mirrors on stalks and a mesh grille were added. Lamps are
curved panels laid on the bodywork by rays swept round each corner, so they
follow every shape. The rims were closed cylinders that hid the spokes, disc and
caliper from the start; they are open now. A status glow on black rubber read as
the tyre's colour, so rubber and bright metal take a fraction of it.

## Nothing a company might change is fixed in code (v0.27.1)

Ahead of a Supabase backend for many companies, every value a workshop might
want different was checked. Five thresholds were numbers in the code — who
counts as a lapsed regular (2 visits, 120 days), how thin stock cover gets
before it is flagged (21 and 10 days), and when a mileage reading counts as old
(30 days). They are now Settings → Timing values with those defaults. The car
view's area words and body-shape names are shop data instead of code, so a
workshop can match its checklist in its own language. **Add customer** offered a
fixed Standard, Silver and Gold; it now offers the shop's own tiers, which closes
one of the four issues listed below. 10 new checks; 703 in all.

Moving the area and shape rules from code to data was checked against the code
as committed: 25 checklist, part and service names and 12 model names land in
exactly the same place before and after.

## The customer's car in 3D, and service life by mileage (v0.27.0)

A **Car view** page: the customer's own car — one of five body shapes, in its
paint colour, with its plate — read three ways. **Inspection** colours each area
by the job's checklist; **Service life** shows the share of each wear part's
interval used, from the mileage and dates on record; **Parts in stock** files the
shelf under the area each part fits. 76 new checks in three sections.

| Area | Checks | Passed |
|---|---|---|
| Car view | 28 | 28 |
| Service life | 32 | 32 |
| The customer's car | 16 | 16 |

### How it was checked

- **The figures** come from a car built inside the test, with check-ins at known
  mileages and dates, so each has one right answer: 8,000 of 10,000 km used,
  time making the oil overdue before distance does, a declined job and unapproved
  extra work not counting, finished-but-unpaid work counting, a record of work
  done elsewhere winning only when it is the more recent, and a record that
  contradicts the odometer being refused.
- **The picture**, which jsdom cannot draw, was checked in a headless Chrome
  with WebGL: all five body shapes, the x-ray view, flying to an area, Service
  life on a car from the demo history, and the page at phone width.

### What the checks caught

- **Dimming in x-ray silently did nothing.** three.js builds opaque and
  transparent materials as different shaders, so making a part see-through needs
  the material rebuilt. Only the screenshot showed it; every test passed.
- **A green glow on every good part made the car noise**, and hid the one red
  brake among it. Only what needs acting on glows now, pulsing for a few seconds
  after a change and then holding still, so a phone is not redrawing forever.
- **The suite ran out of memory.** Each section's shared window lived to the end
  of the run. `S()` now closes them. jsdom still keeps about half a megabyte of
  every closed window, which forcing garbage collection does not free — that is
  jsdom, not the app: the app as last committed leaves the same behind. The
  first 47 sections alone reach about 4.2 GB, so the suite was already at the old
  4 GB limit; the full run peaks near 5 GB and `npm test` now allows 8 GB. The
  lasting fix is to split the suite across processes.

### Found while investigating, and not changed

These were found reading the logic for this work. Each is reproduced in jsdom;
none is fixed here, because each is a decision about how the shop works.

| What | How to see it |
|---|---|
| ~~**Unpriced extra work is charged at zero.**~~ Fixed in v0.28.0. A technician's described-but-unpriced line added during service can be approved and the job paid without it ever being priced. The `needsPrice` check runs only when the quote is first sent | Technician adds "Something else" in service; advisor approves extra work, marks done, takes payment: the line is still `needsPrice` at $0 |
| ~~**Letting advisors see cost also lifts their discount cap.**~~ Fixed in v0.28.0: its own permission. The cap is tested as `!can("cost")`, so ticking one box changes the other | Owner gives advisors "See cost prices"; advisor discounts 300 on a 365 quote |
| ~~**Approve extra work ignores the approve permission.**~~ Fixed in v0.28.0. It is gated on `edit`, unlike approving the quote | Turn off advisors' "Record the customer's answer"; they can still approve extra work |
| ~~**Add customer ignores the shop's tiers.**~~ Fixed in v0.27.1: it now offers the shop's own tiers | — |

## Visual pass, and a chart that lied (v0.25.0)

**The pipeline bars were scaled against the biggest stage.** `width = c/maxC*100`
meant that a shop with one job in each stage drew **every bar 100% full** — five
identical full green bars that read as "full" when they meant "one". A
technician, who rarely has more than one job per stage, saw nothing else.

They are now scaled against the whole pipeline, so a bar is that stage's share
of the work in the shop, with a 4% floor so a single job is still visible and
empty stages read as empty.

The rest was presentation, appended as a v0.25 layer so it wins on source order:

- One elevation language. Cards had a full border *and* a shadow; they now have
  a hairline plus a soft lift, and only the panel and modal get a real shadow.
- Numbers lead their labels — KPI values 24px → 30px, labels muted and smaller.
- Follow-ups were three solid amber blocks competing with the page. The urgency
  now sits on the due date, with a thin amber edge on a neutral row.
- Cards hug their content instead of stretching to match the tallest in the row.
- Pill chips and badges, calmer canvas, consistent 14px radius.

Re-swept afterwards — padding and type changes are exactly what reintroduces
overflow — and it is **CLEAN across 660 screens**, in both light and dark.

## Responsive sweep: 704 screens (v0.24.1)

Re-run after the settings work, widened to **16 widths** (360 → 1920) × 4 roles
× every view plus all four job-panel tabs, with a new check for a grid whose
track is reserved for a card that role-gating hid.

**It found one, and it was visible to the naked eye.** A technician's dashboard
put "My pipeline" in a 487–671px column with a 389–537px empty track beside it,
at every width from 1180 up. The Follow-ups card next to it is `data-edit`, so
CSS hid it from a technician — but `.grid-2` had already reserved its column.
Measured: `visible=1/2` for a technician at 1180, 1280, 1440, 1680 and 1920,
against `2/2` for an advisor and owner.

The card is now left out of the markup for roles that cannot act on it, and a
`.grid-2` left holding one card spans the row. Two checks cover it.

**Final: CLEAN across all 704 screens** — no horizontal overflow, no clipped
text, no stranded grid, and every touch target clear of the 24px minimum in
WCAG 2.5.8.

One process note. An earlier pass of this sweep, driven through the browser
extension, reported touch targets of 28px at exactly 767px — which direct
measurement contradicted (38px, media query matching). The extension-driven run
was unreliable and its tab died mid-sweep; re-running the whole thing in
headless Chrome, which reads the result out of the DOM, gave a stable answer.
**A measurement that disagrees with a direct check is the measurement's fault
until proven otherwise.**

## A shop that sets its own prices and rules (v0.24.0)

Five things a workshop decides for itself were decided in the source code
instead. All five now live in Settings.

**Labour was free text.** Parts have always been picked from the price list, so
a part carries its price automatically — there is even a test called "The part
carries the price list price even though they cannot see it." Labour was a
description typed by hand with a price typed from memory, which meant the same
job could be quoted at two prices by two advisors, and a technician's line was
always flagged **Needs pricing**, physically blocking the quote until an advisor
went back to it.

Labour is now picked from a **service price list** the owner or manager
maintains, carrying a price and an internal cost. A technician picking
"Wheel alignment" adds it at the shop's price without ever seeing the price, and
the quote is no longer held up. **"Something else…"** keeps the old free-text box
for genuine one-offs, still flagged for pricing when a technician writes it.

Quoted lines copy the name and price at the time, so repricing or removing a
service never rewrites a job that is already quoted. Both are tested.

**The other four:**

| Was | Now |
|---|---|
| `money()` hardcoded `"$"` | Currency symbol is the shop's own |
| No tax anywhere | A named tax at a rate the shop sets, shown separately to the customer. Defaults to **zero**, so a shop that is not registered sees exactly what it saw before |
| Advisor discount capped at a hardcoded `0.1` | A percentage in Settings, and the toast quotes the shop's own number |
| `QUOTE_VALID_DAYS = 14` | Configurable, and the quotation footer follows it |
| Quotation showed only the workshop name | Address, phone and registration number, printed under the name. A blank field is left off rather than printed empty |

**Profit is worked out before tax.** `totals()` now returns `net` (the shop's
money) and `total` (what the customer hands over). Margin and profit use `net`,
because the tax was never the shop's to keep — there is a test that turning tax
on does not change the profit figure.

### Two problems the work surfaced

**The suite ran the heap out.** Every check builds a jsdom window and nothing
ever closed one, so they all stayed alive with their timers. At ~600 checks Node
died with "Ineffective mark-compacts near heap limit" — and raising
`--max-old-space-size` to 4GB did not save it, because the leak grew with the
suite. `T()` now closes any window a check opened, while windows built at section
scope sit below a watermark and survive for the checks that share them.

**The suite hardcoded the storage key.** Bumping the seed to `nexauto_demo_v8`
broke every test at once, because `nexauto_demo_v7` was written out in two places
in `suite.js`. It now reads `KEY` out of the source, so the next bump cannot
desync them. The seed version had to move because `settings` gained `services`,
`money` and `shop` — the rule recorded in ARCHITECTURE.md.

## Editable suppliers, behind their own permission (v0.23.0)

Suppliers could be added but never corrected: the list row was a plain `div`,
and there was no edit or delete action anywhere. A typo in a supplier's name was
permanent.

Suppliers now open an edit form, and **Add and edit suppliers** is its own row in
Settings → Roles — on for owner and manager, off for advisor and technician, and
changeable like every other flag. Reading the list stays open to everyone,
because knowing who supplies a part is not sensitive.

**Removing one is refused while anything points at it.** Parts hold
`supplier` and purchase orders hold `supplierId`, so deleting a supplier in use
would leave the inventory and the stock history naming nobody. The refusal says
what is in the way — "still on 6 parts and 1 purchase order" — rather than
cascading or silently orphaning.

Two things the sweep surfaced while adding it:

- The **Add supplier** button was gated with CSS only, so it was hidden but still
  in the page for an advisor. It is now left out of the markup entirely when the
  role lacks the flag, and every supplier action re-checks the permission in the
  handler rather than trusting the button not to be there.
- Two role tests asserted a hardcoded **12 permissions / 48 checkboxes**, so a
  thirteenth permission broke them. They now read the key list out of
  `BASE_PERMS` in the source, which means a permission that exists but was never
  added to the matrix fails instead of passing a stale count.

## Responsive sweep: 616 screens (v0.22.0)

The jsdom suite cannot see layout, so the breakpoints were checked in a real
browser instead. Each of `index.html`'s widths was mounted in a sized iframe —
`resize_window` does not drive media queries in the extension, which renders at a
fixed viewport, so the iframe is what makes the breakpoints fire. Every
combination was walked automatically: **14 widths** (360, 390, 414, 520, 700,
767, 768, 820, 900, 1024, 1180, 1280, 1440, 1680) × **4 roles** × every view
the role can open, plus all four job-panel tabs — 616 screens.

Each screen was checked for three things: the document scrolling sideways, any
element crossing the right edge of the viewport, and text clipped inside its own
box. Elements inside a deliberately scrollable strip (the filter chips, wide
tables) and the closed job panel, which hides with a transform rather than
`display:none`, are excluded — both looked like overflow before that was fixed.

**No horizontal overflow and no clipped text was found at any width.**

The sweep did find that the small controls kept their desktop sizing on phones:

| Control | Was | Now |
|---|---|---|
| Inspection Good / Attention / Problem | 25px | 38px |
| `.btn.sm` (Adjust, Rename, Received, Sign out…) | 29px | 38px |
| Job panel close | 28px | 38px |
| Discount field | 27px | 38px |
| Customer name link | 17px | 29px |
| "View orders" link | 19px | 27px |

All now clear the 24px minimum in WCAG 2.5.8. The touch block sits **last** in
the stylesheet on purpose: `.icon-btn` and `.link-btn` are declared further down
than the `max-width:767px` block, and a media query carries no extra
specificity, so an earlier block silently lost. That is the same class of bug as
the z-index one below — correct CSS that never applied.

## Awaiting payment, and money that arrives later (v0.21.0)

Two gaps a user asked about, and both were real.

**“Mark work done” set a flag and left the job in *In service*.** A finished car
waiting to be collected is a different thing from a car on the ramp, and the
pipeline could not tell them apart. There is now a sixth stage,
**Awaiting payment**, between In service and Completed. Payment is taken from
there, the stalled-job reason distinguishes the two ("work not marked done" vs
"waiting to be collected and paid"), and the dashboard can show how many cars are
finished and waiting.

**Revenue counted money that had not arrived.** `paidToday()` counted any
completed job with a payment date, so a bank transfer that had not cleared showed
up in today's takings. Payment now records whether the money actually arrived.
The job closes either way — the work is done and the car has gone — but anything
marked awaiting funds is excluded from the dashboard and every report until it is
confirmed, and appears under **Insights → Money owed** with its age and a
Received button.

26 checks cover both, including that the stock still moves and the follow-ups are
still created when the money is outstanding, that settling is logged with a name,
that someone without the payment permission cannot settle, and that records
created before `settled` existed still count as paid.

### The bugs this found

| # | Bug | Found by |
|---|---|---|
| 24 | The dashboard pipeline was hardcoded to `STAGES.slice(0,4)`, so the new stage was invisible on it | `The pipeline counts it separately from work in progress` |
| 25 | A job closed with the money still owed showed a plain **Completed** badge in Orders, identical to a paid one — the only sign was in Insights | A user asking where an unpaid job should sit |

Bug 25 was the cost of a design decision made without following it through the
rest of the UI: closing the job is right, but only if the outstanding money is
visible where people actually look. Chased through three screens in the end, each
one reported by the user from what they were looking at: the Orders row badges
**Money owed** instead of Completed with a filter chip beside it; the job's own
progress bar gains a Money owed step between Awaiting payment and Completed and
rests there rather than claiming the job is done; and the dashboard pipeline
grows a Money owed row whenever there is any.

The lesson is worth recording: a state that exists in the data has to exist in
every place the data is drawn, or it is invisible exactly when it matters.

Verified end to end in a browser as well: a job driven from check-in through
inspection, quoting, approval, work done, closed on a bank transfer with the
money outstanding, confirmed absent from revenue, then settled from the Insights
list and confirmed present.

## Two Settings cards had no permission gate (v0.20.0)

Writing the presentation slide that lists who may change what sent me back to
check the claim, and two cards in **Settings → General** turned out to have no
`data-*` gate on them at all:

| # | Bug | Impact |
|---|---|---|
| 22 | The brand colour card was open to every role | A technician could restyle the shop |
| 23 | **The reset card was open to every role** | A technician could wipe every job, customer and part |

Colour is now owner-or-manager, reset is owner-only, and both handlers refuse the
action outright rather than relying on the card being hidden — checks force a
`theme` and a `reset` button into the page as a technician and assert the colour
and the order count are unchanged.

Worth noting how this surfaced: not from a test, and not from using the app, but
from having to write down the permission model precisely enough to put it in
front of someone.

## Setting up a new workshop (v0.19.0)

There was no way to start a workshop that was not the demo. The sign-in page now
offers **Create your workshop**: a name, the owner's own account, and a choice of
whether to keep the sample parts list. It hands back an empty shop — no jobs, no
customers, no history, job numbers from 1001 — with the new owner signed in and
the sample parts at zero stock so the shop counts its own in.

19 checks cover it, including that a failed attempt leaves the demo untouched,
the demo accounts stop working afterwards, and the owner can then add staff
normally.

### The bug this found

| # | Bug | Impact |
|---|---|---|
| 21 | The modal layer sits at `z-index:40`, the sign-in screen at `60`. Any modal opened from the sign-in page rendered **behind** it | The setup form was open, focusable and submittable — and completely invisible |

The tests passed while this was broken, because jsdom has no paint: the classes,
the form fields and the submit all behaved. Only opening it in a browser showed
the form was underneath. Modals now sit above the sign-in screen, and toasts
above modals.

## End-to-end pass, and the bug it found (v0.18.0)

The whole workflow was driven in a real browser, one job from check-in to
payment: sign-in and a failed attempt, check-in with the duplicate-phone and
duplicate-plate guards, inspection as the assigned technician, the technician
adding a part and unpriced work, the advisor pricing and sending, the new
`approve` permission toggled live, approval reserving stock, extra work blocking
payment until approved, payment deducting stock and writing movements, then
inventory, purchasing, customers, reports, insights and all five settings tabs.

### The bug it found

| # | Bug | Impact |
|---|---|---|
| 20 | Whether a finding had been quoted was decided by **substring-matching the finding's name against the line names**. Anyone who typed their own description — which the technician quote flow now encourages — left the finding looking unquoted | On payment the shop got a follow-up telling it to chase a customer about a problem it had just repaired and invoiced |

A quote line raised from a finding now carries that finding's index, so the link
is explicit rather than guessed; the old wording match stays as a fallback for
lines named after the finding. Six checks cover it, including that a line renamed
to something completely different still counts, and that a problem nobody quoted
still raises the follow-up it should.

Two notes for anyone repeating this: `window.confirm` must be stubbed before
driving the app from the console, or the reset button's native dialog freezes the
renderer; and `[data-action="add-labor"]` matches the finding's **Add to quote**
button first, so the plain one needs `:not([data-prefill])`.

## Approving a quote is its own permission (v0.17.0)

Recording the customer's answer was bundled into `edit`, so the only way to let
someone approve a quote was to also let them price and discount it. It is now
its own flag, `approve`, on the Roles matrix and defaulting to today's
behaviour: owner, manager and advisor yes, technician no.

Both handlers refuse the action outright rather than relying on the hidden
button — a check appends an `approve-quote` button to the panel of a role
without the flag, clicks it, and asserts the job stays in quotation.

## Responsive audit (v0.16.0)

Checked at 390px (phone), 768px (tablet, and the width an iPad in split view
actually renders at) and 1024px, across every view, with the order panel open.
The browser extension renders at a fixed 2560px viewport, so window resizing does
not drive media queries — the views were loaded in sized iframes instead, which
get their own viewport, and audited for horizontal page scroll, content clipped
inside its box, and elements past the right edge.

**One real fault.** The four-up grids — quick actions and the KPI row — switched
to four columns at `min-width:700px`. At 768px the 232px sidebar leaves roughly
480px of content, so four buttons got ~110px each and every label wrapped or
collided. Reported by a user from an iPad. Both grids now size by content
(`repeat(auto-fit, minmax(165px, 1fr))`), so the column count follows the space
actually available: two across at 390 and 768, four at 1024 and up.

Everything else came back clean. The remaining horizontal overflow is all inside
containers that scroll on purpose — wide tables in `.table-wrap`, filter chips in
`.chips` — and no view scrolls the page sideways at any of the three widths.

## The permission matrix is editable (v0.15.0)

`PERMS` was a constant. It is now the *default* — an owner opens
**Settings → Roles** and ticks what each role may do, across 11 permissions and
3 editable roles, and the change applies the moment it is ticked.

The owner column is fixed at everything and disabled. `perms()` forces that row
on regardless of what is stored, so re-enabling the checkbox in devtools and
firing the event changes nothing — a check does exactly that and asserts
`canStaff` stays `1` and nothing is written.

The checks follow each grant through to behaviour rather than stopping at the
stored value: granting a technician `price` makes prices appear on lines *and*
switches their quote document from the job sheet to the priced quotation;
granting `config` opens the Lists tab that was showing them a locked card;
revoking `pay` from an advisor removes the payment button while leaving prices
visible.

### The bugs this found

| # | Bug | Found by |
|---|---|---|
| 18 | "Own jobs" was defined as `technicianId === me()`, so any non-technician role with `all` revoked saw **nothing** — the app had no concept of an advisor's own jobs | `Revoking "see every job" limits a manager to their own` |
| 19 | The locked card told a **manager** that "only an owner or manager can change this" on the owner-only Roles tab, and read "What each role is allowed to do **are** set" | Reported by the user from the screen |

Bug 19 got through because the existing checks asserted a locked card was
*present*, never what it said. `settingsLocked()` now takes who may change it and
a full sentence, and three checks read the rendered wording.

That assumption was invisible while `all` was hardcoded on for everyone except
technicians. Making the flag editable is what exposed it. `visibleOrders()`,
`allowedOrder()` and `allowedCustomer()` now share one `isMine()` that counts
either seat on the job.

## Settings a role cannot change (v0.14.0)

Splitting Settings into tabs left a hole: a technician opening **Lists** or
**Timing** saw a completely blank page, because every card on it is gated. Those
tabs now render a locked card explaining that the values are set for the whole
workshop and who to ask. Reported from the screen by a user.

Fixed alongside it: the staff list was rendering each person's **username** and
hiding it with CSS from anyone without account-management rights, which is the
same weak pattern as C1. The username is now left out of the HTML entirely for
those roles — a check asserts it is absent from `innerHTML`, not merely
invisible.

## Everything a shop can configure (v0.13.0)

The hardcoded values a real workshop would want to own are now in
`DB.settings`, editable by an owner or manager. The checklist editor was
generalised into one list editor driving five lists, and the numbers moved into
four grouped cards.

| Now editable | Was |
|---|---|
| Payment methods | `["Card","Cash","PayNow","Bank transfer"]` |
| Part categories | `["Fluids","Filters","Brakes",…]` |
| Stock adjustment reasons | `["Stock count","Damaged","Returned","Other"]` |
| Customer tiers | `Gold` / `Silver` / `Standard`, with `Standard` hardcoded for new customers |
| Follow-up timing | 14 / 30 / 180 days and +10,000 km |
| Stalled-job thresholds | 1–4 days, varying per stage |
| Reorder window | 90 days of usage, 45 days of cover |
| Sign-in policy | 12-hour session, 5 attempts, 60-second lock |

The checks do not stop at "the setting saved" — each one is followed through to
where it is used: a new payment method appears when closing a job, a new category
when adding a part, moving a tier to the top changes what a new customer gets,
tightening the stalled thresholds flags more jobs, a shorter reorder window
changes the note on the Insights table, and a two-attempt lockout locks after
two. Session length is verified by reloading with a session older than the new
limit.

Settings also became four tabs. That page had grown to thirteen cards and nearly
4,000px of scroll; it is now four tabs of 450–2,200px. The tabs broke 54 existing
tests that assumed one long page, which is the honest cost of the change and the
reason the harness now has a `setTab()` helper.

## Quotation preview (v0.12.0)

The quote existed only as an internal working list. There is now a customer-facing
document behind **Preview the customer's quotation**, available both before the
quote is sent and any time afterwards, so an advisor can check what the customer
will read and refer back to it later.

The document carries the workshop's own name (so renaming flows through), the
quote number, issue and validity dates, a status banner that tracks draft → sent
→ approved or declined, the customer and vehicle, the inspection findings written
as plain sentences, the priced lines, and the total. **Cost, margin and profit
never appear in it** — a check asserts the rendered text contains none of those
words. It prints to one page through a print stylesheet that hides the rest of
the app, which is the closest thing to a PDF without a backend.

Technicians open the same document as a **job sheet**: same findings, same work
list and quantities, with every money column, the totals block and the pricing
footnote removed rather than hidden — a check asserts the rendered text contains
no `$` and none of Subtotal, Total, Discount, Unit or Amount. It does not appear
at all until the inspection is finished and something has been quoted. Customer
names go through the same escaping as everywhere else, which a check verifies by
renaming a customer to an `<img>` tag.

## Technicians on the quote, renaming, and the PO list (v0.11.0)

**Technicians can add line items.** The constraint is that they cannot see
prices, so the two cases split: a **part** is picked from stock and carries the
price list's price and cost without ever showing them, while **labour** is
described with no price field at all and lands flagged `needsPrice`. An advisor
sees a red "Needs pricing" badge and a Set price button, and the quote cannot be
sent while any line is unpriced. Every line records who added it, and a
technician can delete only their own unapproved additions. Discount, payment and
pricing stay where they were.

**The workshop can be renamed.** Owners set the name in Settings; it applies to
the sign-in headings, the sidebar and the browser tab.

**The purchase order list shows only what is outstanding**, which is what the
tab's count had always meant — the list itself was showing received orders too.
Received ones sit behind a "Show N received" toggle, since the stock they added
is already in Stock history.

### Bugs these found

| # | Bug | Found by |
|---|---|---|
| 15 | "1 item still need a price" — verb did not agree | Browser check of the send-quote guard |
| 16 | Resetting the demo left the old workshop name in the sidebar | `Resetting the demo restores the default name` |
| 17 | The purchase order tab's badge counted outstanding orders while the list showed all of them | Reported by the user from the screen |

## Login redesign and a misleading quote label (v0.10.0)

The sign-in page is now a split layout: a brand panel with a blueprint grid and
a ghosted vehicle on the left, the form on the right, collapsing to the form
alone below 980px. Two real defects surfaced while building it:

| # | Bug | Impact |
|---|---|---|
| 13 | `input[type=password]` was missing from the base input rule, so every password field fell back to the browser's `2px inset` border | The sign-in and API-key fields did not match any other input in the app |
| 14 | A technician looking at a **draft** quote was told "Waiting for customer approval" | Nothing had been sent to anyone. The job was waiting on an advisor to price it, and the label said the opposite |

Bug 14 came from a user asking why a job would not move on. The footer now
distinguishes the two states — "Waiting for an advisor to build the quote" while
the quote is a draft, "Quote sent, waiting for the customer" once it has gone out
— and the empty line-item list tells a technician to leave a note instead. Seven
checks cover both labels, the advisor's buttons, and turning an inspection
finding into a quote line.

## Insights, reminders and the AI panel (v0.9.0)

**Ageing.** Jobs now record when they entered their current stage, so the app can
say *why* something is stuck and for how long — "quote sent, waiting on the
customer, 4 days in quotation" rather than just an age. The count deliberately
measures time in the stage, not time since check-in: a job open six days that
moved yesterday is fine, one open two days that has not moved in two is not.
Checks cover each stage's rule, that fresh and closed jobs are never flagged,
that clearing the hold-up removes the row, and that a technician sees only their
own.

**Reorder suggestions.** Usage is measured from the actual sale movements of the
last 90 days, so the suggested quantity is grounded in what the workshop really
consumes rather than a fixed multiple of the reorder point. A check recomputes
monthly usage from the movement log and compares it to what the table prints, and
another asserts that every part left off the list is genuinely above its reorder
point.

**Editable inspection checklist.** The 10 points were hardcoded. Owners and
managers can now add, rename, reorder, remove and restore them in Settings.
The important property is that jobs already under way keep the list they started
with — orders store their own copy — and the inspection tab counts that job's own
list rather than the current template. Both are tested.

**AI panel.** Off until someone adds their own Anthropic key. The checks cover
the gating, key validation, disconnect, and that the key is never written into the
page. Verified separately in the browser by stubbing `fetch` and reading the
outgoing request: correct endpoint, `claude-opus-5`, a 4.7KB context — and, for a
technician, a payload containing only their own jobs with no cost, price or
revenue fields at all. That last point is the one worth keeping: the AI context is
filtered by role before it leaves, which is what C1 in SECURITY.md says the rest
of the app should do.

## Editing a job, and jobs per technician (v0.8.0)

**Technicians can reassign and correct a job.** The inline technician dropdown
was only rendered for roles with `edit`, so a technician who checked a vehicle in
could not hand it to whoever actually picked up the work. It is replaced, for
every role, by an **Edit details** button covering technician, mileage and
complaint. Handing a job to someone else closes the panel and drops it from the
sender's list, with a toast naming who has it now — the alternative is a job that
silently vanishes. Mileage still cannot fall below the vehicle's *previous*
visit, but may be corrected downwards when there is no earlier visit, because the
common case is a typo at check-in.

**Reports list completed jobs per technician.** The bar chart had no numbers
against it. Each technician now has a row with their completed job count and the
revenue behind it, sorted busiest first. Checks assert the counts match the
orders in the selected range, that they sum to the shop's paid-job total, and
that the per-technician revenue sums to the headline revenue figure.

### The bug this release fixes

The seed version stayed at `5` while the seed itself changed twice — six months
of history in v0.6.0, job notes in v0.7.0. Because the app reseeds only when
`DB.v` differs, **anyone who had opened the demo before those releases kept their
old data and saw an empty report**. The version and storage key are now `6`, and
both carry a comment saying to bump them whenever the seed gains a field. This is
the kind of fault no test catches, because every test starts from empty storage.

## Technician check-in, job notes and part photos (v0.7.0)

Three changes, 38 new checks:

**Technicians can check a vehicle in.** Previously the New order button was
hidden behind the broad `edit` flag, which also covers quotes, discounts and
follow-ups. Check-in now sits behind its own `checkin` flag, so technicians get
exactly that one capability and nothing else — a check asserts their other five
flags are unchanged. The job defaults to the technician who checked it in,
because assigning it elsewhere would make it vanish from their own list. All the
existing check-in validation (duplicate phone and plate, open job on the vehicle,
mileage regression) still applies to them.

**Job notes are a shared thread.** Any role that can open an order can read and
write notes; a note written by a technician is checked to be visible to the
advisor and to the owner. Notes are escaped (a check stores
`<img src=x onerror=...>` and asserts no element is created), capped at 500
characters, rejected when blank, and the thread goes read-only once the job
closes.

**Parts can carry a photo.** Images are resized in the browser before saving —
verified in Chrome, where a 1200×900 PNG became a 2.9KB JPEG data URL — because
they share the same localStorage budget as everything else. `save()` now reports
a full-storage failure instead of swallowing it. The jsdom checks cover the data
path (save, render, pre-fill, clear, persist); the resize itself needs a real
canvas and was checked in the browser.

## Six months of data (added in v0.6.0)

The demo now generates 182 days of closed jobs — 294 orders across 53 customers,
with 326 stock movements — from a fixed seed, so every visitor and every test run
sees the same history. The reports read that history instead of the hardcoded
arrays they used before.

The 53 new checks cover:

- **Shape of the data:** history reaches back 165–190 days and runs up to today,
  order numbers are unique and sit below the live jobs, `nextWO` is still free,
  and every order points at a customer, vehicle, technician and advisor that
  exist.
- **Internal consistency:** every completed job's recorded payment equals its
  computed total, declined jobs carry no payment, part prices match the price
  list, mileage never goes backwards across a vehicle's visits, and sale
  movements reference real jobs.
- **Determinism:** two fresh instances produce an identical dataset.
- **Reports arithmetic:** revenue, gross profit, average ticket and approval rate
  are each recomputed from the orders and compared against what the KPI shows,
  for both the 30-day and 6-month windows. Parts and labor percentages sum to
  100.
- **Ranges:** the 7-day, 30-day and 6-month chips change the figures in the right
  direction and keep the selection highlighted.
- **By role:** managers see shop revenue, advisors do not, and a technician's
  "jobs completed" is their real count — not a padded one.
- **Orders list:** opens on live jobs rather than six months of history, caps at
  25 rows with a working "show more", chip counts match the data, and search
  finds a historical job by number.

### Bugs this found

| # | Bug | Found by |
|---|---|---|
| 10 | Chart.js was loaded from a cdnjs URL that returns **404**, so every chart in Reports had silently been blank — including on the live site | Browser check; jsdom strips the tag, so no test could have caught it |
| 11 | Two jobs on the same day could be timestamped out of order, making a vehicle's mileage appear to go backwards | `Mileage increases across each vehicle's visits` |
| 12 | Parts and labor percentages were rounded independently and could sum to 99% or 101% | `Parts and labor split adds up to 100%` |

Bug 10 is the one worth noting: the charts were broken before this change and
nothing flagged it, because the test harness removes external scripts and the
failure is silent by design (`if(typeof Chart === "undefined") return;`). It was
only visible by opening the page. The fix pins a version that exists and adds the
SRI hash that [SECURITY.md](SECURITY.md) M3 asked for.

## Login coverage (added in v0.5.0)

Every user switch in the suite now goes through the real login form rather than a
dropdown, so the 113 original checks exercise authentication as a side effect.

What the 49 new checks cover:

- **Getting in:** correct credentials for all four roles, case-insensitive and
  trimmed usernames, case-sensitive passwords, the demo-account shortcut.
- **Being kept out:** wrong password, unknown user, empty fields, deactivated
  accounts, and a locked account refusing even the correct password.
- **Not leaking:** an unknown username and a wrong password return the identical
  message, so the form cannot be used to discover who works here. Passwords never
  appear in readable form in storage, and the field is cleared after a failure.
- **Lockout:** five failures locks the account for 60 seconds; a successful
  sign-in or a password reset clears the counter.
- **Sessions:** "Keep me signed in" survives a reload and the unticked case does
  not; a session older than 12 hours, one naming an unknown user, one naming a
  deactivated user, and a corrupt one each force a fresh sign-in.
- **Sign-out:** clears both storages, closes any open panel, and a reload
  afterwards still shows the login screen.
- **Credentials:** owners can reset a password (the old one stops working) and
  change a username (the new one signs in); duplicate usernames, malformed
  usernames and passwords under six characters are rejected.
- **Isolation:** signing out and back in as another role swaps permissions and
  leaves none of the previous user's view on screen.

Verified separately in a real browser: login, failed attempt with the countdown,
sign-in as owner, manager and technician, technician seeing only their own four
jobs with no prices, session surviving a reload, and a clean console throughout.

## Bugs found and fixed during testing

| # | Bug | Impact | Fix |
|---|---|---|---|
| 1 | Duplicate phone accepted at check-in | The same customer existed twice, so history was split | Blocked, and the existing customer is named |
| 2 | Duplicate plate accepted at check-in | One car had two owners | Blocked, and the owner is shown |
| 3 | The same car could be checked in twice | Two open jobs, so double billing | Blocked, and the open job is named |
| 4 | Mileage could go backwards | Wrong service reminders | Must be at least the last recorded mileage |
| 5 | A discount change didn't reset a sent quote | The customer approved an unseen price | Quote returns to Draft |
| 6 | Duplicate "next service" follow-ups | Reminder list clutter | Older ones close automatically |
| 7 | A new user was missing from the sign-in list | A reload was needed | Updates immediately |
| 8 | A technician with open jobs could change role | Jobs pointed at a non-technician | Blocked until reassigned |
| 9 | Payment was possible with no items | A job could close for $0 | Blocked |

## Earlier audit fixes

- Sign-in is by user rather than by role, so role edits take effect.
- Technicians can't open other technicians' jobs or customers.
- Parts are reserved when a quote is approved, and available = on hand − reserved.
- Extra work added during service needs customer approval before payment.
- Only owners and managers can change prices. Advisor discounts are capped at 10%.
- A stock history ledger records every receive, sale and adjustment.
- Users are deactivated, not deleted, so history is kept.

## All checks

### 1 Check-in

- ✅ New customer + new vehicle creates order in Reception
- ✅ Plate saved in uppercase
- ✅ Order number increments (WO-1048)
- ✅ Activity log records who checked in
- ✅ Required fields enforced
- ✅ Duplicate phone for new customer is rejected
- ✅ Duplicate plate for new vehicle is rejected
- ✅ Same vehicle cannot be checked in twice while a job is open
- ✅ Mileage lower than last visit is rejected
- ✅ Existing customer, existing vehicle, valid mileage works
- ✅ Check in from customer page pre-selects the vehicle
- ✅ No script errors

### 2 Inspection

- ✅ Checklist is locked in Reception
- ✅ Start inspection moves to Inspection stage
- ✅ Cannot finish with unchecked items
- ✅ Button shows how many items are left
- ✅ Notes are saved
- ✅ Finish moves to Quotation with draft quote
- ✅ Problem items appear as findings with "Add to quote"
- ✅ Checklist locks after inspection
- ✅ No script errors

### 3 Quotation

- ✅ Cannot send an empty quote
- ✅ Add part from stock copies price and cost
- ✅ Adding same part twice merges quantity
- ✅ Zero quantity rejected
- ✅ Add labor
- ✅ Totals are correct (2x180 + 150 = 510)
- ✅ Profit shown to owner (510 - 200 = 310, 61%)
- ✅ Discount cannot exceed subtotal
- ✅ Owner can give a large discount
- ✅ Send quote sets status Sent
- ✅ Editing items after sending returns quote to Draft
- ✅ Changing discount after sending returns quote to Draft
- ✅ Remove item works and logs its name
- ✅ No script errors

### 4 Approval and stock

- ✅ Approve reserves parts (brake pads reserved 1)
- ✅ Approval blocked when not enough available stock
- ✅ Warning shown when adding more than available
- ✅ Receiving a PO makes approval possible
- ✅ PO receive writes stock history
- ✅ Two jobs cannot both take the last parts
- ✅ Decline creates follow-up and does not touch stock
- ✅ No script errors

### 5 Service and payment

- ✅ Extra work added in service needs approval
- ✅ Payment button hidden while extra work pending
- ✅ Approve extra work unlocks payment
- ✅ Payment closes order with correct amount (320 + 60 = 380)
- ✅ Stock deducted and reservation released (oil 38 → 37, reserved 0)
- ✅ Sale written to stock history
- ✅ Next service follow-up created
- ✅ Old open "service due" follow-up for same customer is closed (no duplicates)
- ✅ Cannot take payment on an order with no items
- ✅ Removing an approved part in service releases its reservation
- ✅ Revenue today updates on dashboard
- ✅ No script errors

### 6 Inventory

- ✅ Available = on hand − reserved shown
- ✅ Add part
- ✅ Duplicate SKU rejected
- ✅ Adjust stock writes history with reason
- ✅ Cannot adjust below reserved
- ✅ Search filters parts
- ✅ Reorder low stock pre-fills lines
- ✅ New PO with multiple lines
- ✅ Receive PO adds to stock
- ✅ Received PO cannot be received again
- ✅ Add supplier
- ✅ No script errors

### 7 Customers and follow-ups

- ✅ Add customer with vehicle
- ✅ Add second vehicle to customer
- ✅ Duplicate plate on add vehicle rejected
- ✅ Customer history lists their orders
- ✅ Follow-ups sorted with overdue first
- ✅ Book follow-up opens check-in for that customer and closes the follow-up
- ✅ Mark follow-up done
- ✅ Search by plate
- ✅ Names with HTML are shown as text (no injection)
- ✅ No script errors

### 8 Roles and permissions

- ✅ Owner sees revenue, cost, add user
- ✅ Manager sees profit but cannot manage users
- ✅ Advisor: no revenue/profit on dashboard
- ✅ Advisor: sees selling price, not cost
- ✅ Advisor: discount capped at 10%
- ✅ Advisor: cannot add parts or change prices
- ✅ Advisor: price change attempt is ignored even if forced
- ✅ Advisor: reports hide shop revenue
- ✅ Technician: only own jobs listed
- ✅ Technician: cannot open another tech's job
- ✅ Technician: no prices anywhere on own job
- ✅ Technician: cannot edit items or send quote
- ✅ Technician: can do inspection on own job
- ✅ Technician: can mark work done but not take payment
- ✅ Technician: customers limited to own jobs
- ✅ Technician: customer history hides other techs' jobs
- ✅ Technician: follow-ups and purchase hidden
- ✅ No script errors

### 9 User management

- ✅ Add user
- ✅ Duplicate name rejected
- ✅ New user appears in sign-in list
- ✅ New technician appears in check-in technician list
- ✅ Change role takes effect
- ✅ Cannot demote the last owner
- ✅ Cannot change a technician with open jobs to another role
- ✅ Cannot deactivate a user with open jobs
- ✅ Deactivate keeps history (name still shown on old jobs)
- ✅ Cannot deactivate yourself
- ✅ Signing in as a demoted user uses their new permissions
- ✅ No script errors

### 10 Settings and saving

- ✅ Theme colour applies
- ✅ Data survives a page reload
- ✅ Signed-in user survives reload
- ✅ Order counter survives reload (no duplicate WO numbers)
- ✅ Reset restores demo data
- ✅ No script errors

## Not covered by automated tests

- Visual layout on real phones and laptops (check it by hand before a demo)
- Chart rendering (Chart.js isn't loaded in the test browser)
- Real multi-user use (the demo stores data per browser)
