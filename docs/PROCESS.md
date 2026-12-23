# Business processes

## 1. Work order lifecycle

```mermaid
flowchart TD
  A["Check in<br/>advisor or technician"] --> B["Inspection<br/>configurable checklist"]
  B --> C["Quotation<br/>draft, then sent"]
  C --> D{Customer decides}
  D -- Declined --> X["Declined<br/>follow-up after a set number of days"]
  D -- Approved --> E["Parts reserved"]
  E --> F["In service"]
  F -- "extra work added" --> F2["Needs approval"]
  F2 -- approved --> F
  F --> W["Awaiting payment<br/>finished, waiting to be collected"]
  W --> G["Payment and close"]
  G --> H["Follow-ups created"]
```

### Stages

| Stage | Who works on it | What happens |
|---|---|---|
| Reception | Advisor or technician | Vehicle checked in, complaint and mileage recorded, technician assigned. A technician checking in is assigned the job by default |
| Inspection | Technician | Each point on the checklist is marked Good, Attention or Problem, with an optional note. The checklist is whatever the shop configured when the job was created |
| Quotation | Advisor, with the technician | Anyone on the job adds parts and work; only an advisor prices it, discounts it and sends it |
| In service | Technician | Work is done. Any extra work needs customer approval |
| Awaiting payment | Advisor | Work is finished and the car is parked waiting to be collected and paid for |
| Completed | Advisor | Payment taken, stock deducted, follow-ups created |
| Declined | — | Customer said no. A follow-up is created, and no stock is used |

### Stage gates

| From → to | Rule | Message if blocked |
|---|---|---|
| Check in | Search first: the new-customer form opens only with **New customer** (round 6) | "Find the customer first: search by name, phone or plate, or tap New customer." |
| Check in | Unique plate for a new vehicle. A phone already on another customer only warns (a family, a company); pressing Check in again saves | Names the plate owner, or "Check: 9123 4567 is also on …" |
| Check in | The vehicle has no other open job | Names the open job |
| Check in | Mileage is at least the last recorded mileage | Shows the last mileage |
| Inspection → Quotation | Every checklist point is marked | "Check all N remaining items first" |
| Quotation → Sent | At least 1 line item | "Add at least one item before sending" |
| Quotation → Sent | No line is still waiting on a price | "N items still need a price" |
| Quotation → Sent | The person has `edit`; sent on WhatsApp, as a printed/PDF copy, or marked as sent (given in person) | "Ask an advisor to send the quote" |
| Sent → Approved | The quote is within its valid days from when it was sent; past that, "Expired on …" and a question before approving | "This quote expired on …" |
| Sent → Approved or Declined | The person has the `approve` flag | Buttons hidden; forcing one is refused |
| Sent → In service | Enough available stock for every part | "Only N available for part. Raise a purchase order first." |
| In service → Awaiting payment | The technician marks the work done, only while in service | "Work can be marked done only while the job is in service" |
| Awaiting payment → Completed | No unapproved extra work, and the order has at least 1 item | Payment button hidden or blocked |
| Completed | A receipt (no GST), tax invoice (GST charged and the GST registration no. set) or invoice (money not in yet) can be printed or sent on WhatsApp. GST charged with no number prints as a receipt or invoice, with a note on screen, until the number is set; then it prints as a tax invoice, bills paid before included. Take payment warns while GST is charged with no number (the payment saves as usual). A tax invoice over $1,000 incl. GST with no customer address warns on screen. A paid job's lines can't be removed | Needs `price` |

### Quote rules

- Adding or removing an item, or changing the discount, after sending returns the quote to **Draft**. The customer must see the new price before approving.
- The discount can't exceed the subtotal. Advisors are capped at 10%.
- Prices and costs are **copied onto the line** when it's added, so later price changes don't alter existing quotes or invoices.
- Totals, profit and margin are always **calculated from the lines**, never stored.
- **Raising a line from a finding links the two.** Use *Add to quote* on the finding rather than typing a line fresh: the line records which inspection point it answers, so renaming it changes nothing and the shop is never reminded to chase work it has already done.
- **Recording the customer's answer is separate from building the quote.** They are two permissions, so a shop can let one person price and another close the loop.
- A technician may add lines but never price them. A part carries the price list's price and cost without showing either; work they describe is saved unpriced and flagged until an advisor sets a price.

### The quotation document

Any role on the job can open the quote as a document. An advisor sees the
customer's version — quote number, issue and validity dates, findings written as
sentences, priced lines and the total, with no cost or margin anywhere. A
technician gets the same document as a **job sheet**: the findings, the work and
the quantities, with the money columns left out of the document rather than
hidden inside it. It prints to one page.

The terms at its foot are the shop's own wording (Settings → General → Workshop
details); the line saying how long the quotation is valid is always added from
the quote-validity setting. The health report closes with the shop's own note
the same way. Job and purchase-order numbers use the shop's prefix and next
number (Settings → General → Numbering, owner only); a number already issued is
skipped rather than reused.

### Shared job notes

Every job carries a note thread that everyone working it can read and write,
technicians included. It is the channel for anything that is not a priced line —
what was found, what the customer said, what to check next. Notes are capped at
500 characters and the thread becomes read-only once the job closes.

## 1b. Stalled jobs

An open job that has not moved on is flagged on the dashboard and in Insights,
with the reason and the number of days **in its current stage** — not days since
check-in, because a job that is six days old but moved yesterday is healthy.

| Stage | What the flag says |
|---|---|
| Reception | Checked in, inspection not started |
| Inspection | Inspection started, N items still unchecked |
| Quotation | Quote sent and waiting on the customer, or built and never sent, or not started |
| In service | Work not marked done, or finished and waiting for payment |

Amber and red thresholds are set in **Settings → Timing**, so a shop decides
what "too long" means.

## 2. Stock flow

```mermaid
flowchart LR
  PO["PO received"] -->|"+ on hand"| AV["Available"]
  AV -->|"quote approved"| RS["Reserved"]
  RS -->|"payment"| SOLD["Sold, - on hand"]
  RS -->|"item removed"| AV
  ADJ["Manual adjust"] -->|"+/- on hand"| AV
```

- **Available = on hand − reserved.** Quotes, approval checks and low-stock alerts all use *available*.
- Approval **reserves** parts, so two jobs can't both take the last unit.
- Payment turns the reservation into a sale: on hand goes down and reserved goes down.
- Removing an approved part during service releases its reservation.
- Stock can't be adjusted below the reserved quantity.
- Every change writes a **stock movement** (receive, sale or adjust), with a reference, a reason and the user who made it. You can see these in **Inventory → Stock history**.

## 3. Purchasing

1. Create a PO manually, use **Reorder low stock** (every part at or below its reorder level), or use **Draft purchase order** from Insights, which pre-fills the suggested quantities worked out from real usage.
2. The PO status is **Ordered**.
3. **Receive** adds the quantities to on-hand stock, writes stock movements, and sets the status to **Received**. A PO can only be received once.
4. Received orders drop off the list, since the stock they added is already in **Stock history**. A toggle brings them back.

### How the reorder suggestion is worked out

Usage comes from the sale movements of the last 90 days, giving a daily rate.
Days of cover is available stock divided by that rate. A part is suggested when
it is at or below its reorder point, or has less than three weeks of cover, and
the quantity tops it up to about 45 days. Both windows are set in
**Settings → Timing**.

## 3b. Money that arrives later

Some customers pay on the spot; some pay by transfer, cheque or on account. The
job does not wait for the money, because the work is finished and the car has
gone — what is outstanding is cash, not work.

So payment records **whether the money arrived**:

| | The job | Stock | Revenue | Follow-ups |
|---|---|---|---|---|
| Received now | Closes | Deducted | Counted | Created |
| Awaiting funds | Closes | Deducted | **Not counted** | Created |

Anything still owed is visible in two places. In **Orders** the row carries an
amber **Money owed** badge in place of Completed, and a *Money owed* filter lists
them — the filter chips run in the same order as the job's own progress bar, so
Money owed sits between Awaiting payment and Completed rather than at the end.
Under **Insights → Money owed** you get the amount, the method, how many
days it has been outstanding and a **Received** button that settles it.

Both places that draw progress say so too. The job's own bar gains a **Money
owed** step between Awaiting payment and Completed, resting there in amber, with
Completed not yet reached — so the bar never claims a job is finished while the
money is out. The dashboard's **Workshop pipeline** gains a Money owed row
whenever there is any, after the stages and in amber, because it is value
sitting outside the flow rather than a step in it. Both disappear the moment it
is settled.

**Why the job closes rather than staying open.** "Awaiting payment" means the car
is still on the forecourt and nobody has paid. Money in flight is a different
thing: the car has gone and the work is finished. Keeping the job open would
merge the two, so the open-jobs list would stop answering "what is in my
workshop", and a transfer that takes a fortnight would sit in the stalled-job
warnings for a fortnight. The work is complete; the money is tracked separately. Settling is written to the job's activity log with the name of
whoever confirmed it. Until then the money stays out of the dashboard's revenue
and out of every report.

A job with no `settled` field at all — anything created before this existed —
counts as paid, so history is unaffected.

## Where a price comes from

Neither a part's price nor a labour price is typed from memory.

| Line | Price comes from | Who can change the source |
|---|---|---|
| Part | The inventory price list | Anyone with `cost` |
| Labour, picked from the list | **Settings → Lists → Services and labour prices** | Owner or manager (`config`) |
| Labour, "Something else…" | Typed on the job | Anyone with `price`; a technician leaves it for an advisor |

A technician has no `price` right, so they see the service names with no figures
beside them — but the line they add still carries the shop's price. That is the
same rule parts have always followed, and it is why a technician's labour no
longer blocks the quote waiting to be priced.

Removing or repricing a service does not touch jobs already quoted: every line
copied the name and price when it was added.

## Tax

`settings.money.taxRate` defaults to **0**, and at zero there is no tax line
anywhere — a shop that is not registered sees what it always saw. Above zero,
the tax is worked out on the discounted amount and shown as its own line to the
customer, under whatever name the shop uses (GST, SST, VAT).

Profit and margin are worked out on the amount **before** tax, because the tax
was never the shop's money to keep.

## 3c. Service life

The car view's **Service life** shows, for one car, how much of each scheduled
wear part's interval has been used. The schedule is the shop's own, in
**Settings → Lists**. The defaults are set for hot, humid, stop-start driving
from the sources at the end of this section, and are meant to be changed: the
maker's schedule for a given engine has the final word.

| Question | Answer |
|---|---|
| What is the car's mileage? | The highest odometer reading on record: any check-in, declined jobs included, or a record of work done elsewhere |
| And where is it likely to be now? | With two readings a month or more apart, the car's own pace in km a day gives an estimate of today's mileage, and a forecast of the month each distance item falls due. The bars stay on the recorded reading; the estimate is shown beside them, labelled as one. With one reading, no estimate is made |
| When was a part last done? | The latest job for this car whose work was done — **Completed** or **Awaiting payment** — with an approved line for a part or service linked to the item. A declined job, or extra work the customer never approved, does not count |
| And if it was done elsewhere? | Staff record the month and, for a distance item, the odometer. It counts when it is more recent than any job here; a later job here takes over. A record that contradicts a reading before or after it is refused |
| How is the share worked out? | Distance used ÷ interval, and time used ÷ interval, and the larger of the two — whichever comes first. Time is measured to the calendar date the item falls due |
| What colour is it? | Red at 100% or more. Amber from the shop's warning line (80% unless changed in **Settings → Timing**). Green below that |
| Parts replaced on wear? | Brake pads, tyres, shock absorbers, wiper blades and the battery are marked **on condition**: they are changed when they measure worn, not on a date. Their interval is a usual life, and past it the page says "past its usual life — check it" instead of "overdue" |
| What did the last inspection say? | Each item shows the latest inspection of its area of the car: the result, the point, its note, the job and the mileage |
| What if nothing is on record? | **No record** — never a percentage. If the car is past a full interval, it says the part has fallen due at least that many times since new, and suggests asking |
| A part the car does not have? | **Not on this car** takes the item out of that car's reckoning, and can be undone |
| What about the job in the workshop now? | Its lines are flagged **On this job's quote**, and count once the work is done |

**The list is the items themselves**, most urgent first: overdue, then due soon,
then no record, then fine, then anything marked not on this car; within each,
the most used first. Each row says where the part is in a few words ("Under the
bonnet", "At each wheel"). Picking an item opens it with the full sentence —
"At each wheel, inside the caliper that squeezes the disc" — and the 3D car
lights that exact part in red, amber or a plain selection blue, dims everything
else in x-ray, and turns the camera to it (to the front wheel on the near side
for a part at every wheel). The arrows step through the list in the same order;
tapping a part on the car opens its item.

Which part an item is belongs to the shop: **Where on the car** in its schedule
entry offers every part the model draws, grouped by area, or "elsewhere in" an
area when no single part fits.

The pins on the car still sum up each area by its worst item, and tapping one
shows everything in that area. "No record" outranks fine on purpose: a part
nobody can vouch for is worth a question. An area with nothing scheduled says so.

From the car view, anything due goes on the job in the workshop with **Add to
quote**, which opens the usual form with the linked service or part already
picked; and **Health report for the customer** prints the car's state on one
page, without prices.

### Where the default intervals come from

Researched for a hot, humid city with mostly stop-start driving. Where sources
disagree, the default takes the shorter, "whichever comes first" reading.

| Item | Default | Basis |
|---|---|---|
| Engine oil and filter | 10,000 km or 6 months | Singapore manuals and workshops put stop-start city driving at 10,000 km or 6 months and warn against long-life intervals in this traffic ([Revol](https://www.revol.com.sg/glossary/oil-change/), [Torque](https://www.torque.com.sg/27643/can-extend-cars-oil-change-interval/), [Eathealthy](https://eathealthy365.com/a-singapore-car-maintenance-schedule/), [Liqui Moly](https://www.liqui-moly.com/en/us/products/tips-and-topics/when-are-shortened-oil-change-intervals-useful.html)) |
| Brake fluid | 40,000 km or 2 years | Two years is the common benchmark for DOT 4 when the handbook is silent ([Cars.com](https://www.cars.com/articles/how-often-should-i-refill-my-brake-fluid-1420682927143/), [YourMechanic](https://www.yourmechanic.com/article/how-often-should-brake-fluid-be-changed)) |
| Brake pads | about 40,000 km, on condition | Pads typically last around 50,000 km and makers set inspections rather than intervals ([Haynes](https://haynes.com/en-gb/tips-tutorials/what-is-lifespan-brakes), [Jax Tyres](https://www.jaxtyres.com.au/knowledge/services-repairs/brake-service)) |
| Tyres | about 50,000 km or 5 years, on condition | Replaced on tread depth: 1.6 mm is the legal minimum in Singapore, and about 3 mm is the advised point ([Bridgestone](https://www.bridgestone.com.sg/en/tyre-clinic/drivers-essential/how-to-check-your-tyre-tread), [Torque](https://www.torque.com.sg/?p=65078)) |
| Wheel alignment | 10,000 km or 1 year | A yearly check, or every 10,000–15,000 km ([Continental](https://www.continental-tires.com/products/b2c/tire-knowledge/wheel-alignment/), [Firestone](https://www.firestonecompleteautocare.com/blog/alignment/is-it-time-for-a-wheel-alignment/)) |
| Battery | 2 years, on condition | Two to three years in Singapore and Malaysia heat; test it from about two years ([GetGo](https://getgo.sg/blog/car-battery-replacement-guide), [Motorist](https://www.motorist.my/article/6281/why-malaysia-s-heat-kills-your-car-battery)) |
| Wiper blades | 6 months, on condition | Six to twelve months, nearer six where the sun is hot ([Mavis](https://www.mavis.com/learning-center/know-replace-wiper-blades/), [NAPA](https://knowhow.napaonline.com/wiper-blade-replacement/)) |
| Cabin air filter | 10,000 km or 1 year | About a year normally; 10,000–12,000 km in dusty or humid air, where a damp filter grows mould ([Cars.com](https://www.cars.com/articles/whats-a-cabin-air-filter-and-when-should-you-replace-it-1420668943312), [Filterbuy](https://filterbuy.com/resources/filters/cabin/how-often-to-change/)) |
| Timing belt | 100,000 km or 5 years | 60,000–160,000 km by maker, ideally changed by five years; chain engines have no interval, which **Not on this car** covers ([Bosch](https://www.boschcarservice.com/ie/en/services/timing-belt-replacement/), [Carsales](https://www.carsales.com.au/editorial/details/advice-when-do-i-need-to-replace-my-timing-belt-116152)) |
| Shock absorbers | about 80,000 km, on condition | No published interval turned up; kept as a usual life that prompts a check |

Coolant is not on the default schedule because the sample catalogue has no part
or service for it; long-life coolant runs about 3–5 years by maker
([Jalopnik](https://jalopnik.com/2003228/how-often-to-change-coolant/)), and a shop
that does it adds the item and links its own service.

## 4. Follow-ups

| Type | Created when | Due |
|---|---|---|
| `service-due` | An order is paid (next service at mileage + a configured distance) | Configurable, 180 days by default |
| `inspection-finding` | An order is paid with an Attention item, or a Problem that wasn't quoted | Configurable, 30 days by default |
| `declined-quote` | A quote is declined | Configurable, 14 days by default |
| `custom` | Added by hand: **+ Follow-up** on the customer's page, by anyone who can edit | The date picked, today or later |
| `insurance`, `road-tax` | Older hand-made rows in the demo data | As set |

- When a new `service-due` is created, older open `service-due` follow-ups for the same customer are closed, so there are no duplicates.
- Follow-ups are sorted by due date, and overdue ones are shown in red.
- **Book** opens check-in for that customer and closes the follow-up once the check-in succeeds.
- A hand-made follow-up offers the shop's own reasons (Settings → Lists → Follow-up reasons) and takes any other wording typed in.

## 5. The dashboard's analysis

Below what needs doing now, the dashboard shows how the workshop is doing over
7 days, 30 days, 90 days or 6 months. Every figure is worked out from the jobs
on each view; nothing is stored.

| Figure | How it is worked out |
|---|---|
| Revenue, gross profit, margin | Jobs paid in the period, money owed excluded until it arrives. Profit and margin are before tax |
| Jobs finished and paid | The same jobs, counted |
| Average job | Revenue ÷ jobs, to the whole currency unit |
| Cars checked in | Jobs created in the period |
| Quotes approved | Of the jobs checked in whose customer has decided, the share approved |
| Check-in to paid | Average time from check-in to payment for the jobs paid |
| New customers | Customers whose first visit ever falls in the period |
| Job flow | The cars checked in, and how many reached quoted, approved, work finished and paid; declined ones counted with what they were worth |
| Where the money comes from | Parts against labour, and the six biggest earners (labour by service, parts by category), at line prices before discount |
| Team | Each technician's paid jobs, open jobs and check-in-to-paid time |
| Customer cars due for service | Every customer's car run through Service life. Only overdue and due-soon items count — a car with no record is not a sale you can be sure of. Cars already in the workshop are left off the call list |
| Busiest days | Check-ins in the period by weekday |

Each headline figure sits beside the same figure for the period just before,
of equal length. When the records do not reach back that far — a shop in its
first months — it says there is nothing to compare rather than showing a rise of
hundreds of percent. A rate is compared in percentage points; for check-in to
paid, less is better.

What each role sees: the owner and manager everything; an advisor the same
without revenue, profit, the money split or the average job; a technician only
the jobs they are on, with no money anywhere, no team and no customer list.

