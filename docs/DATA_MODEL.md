# Data model

## Entity relationship diagram

```mermaid
erDiagram
  CUSTOMER ||--o{ VEHICLE : owns
  VEHICLE ||--o{ WORK_ORDER : "serviced in"
  USER ||--o{ WORK_ORDER : "advisor or technician"
  WORK_ORDER ||--|{ INSPECTION_ITEM : checks
  WORK_ORDER ||--o{ ORDER_ITEM : contains
  WORK_ORDER ||--o| PAYMENT : "paid by"
  WORK_ORDER ||--o{ ACTIVITY_LOG : records
  WORK_ORDER ||--o{ JOB_NOTE : carries
  PART ||--o{ ORDER_ITEM : "used as"
  SERVICE ||--o{ ORDER_ITEM : "quoted as"
  SUPPLIER ||--o{ PART : supplies
  SUPPLIER ||--o{ PURCHASE_ORDER : receives
  PURCHASE_ORDER ||--|{ PO_LINE : lists
  PART ||--o{ PO_LINE : ordered
  PART ||--o{ STOCK_MOVEMENT : tracked
  CUSTOMER ||--o{ FOLLOW_UP : gets
  WORK_ORDER |o--o{ FOLLOW_UP : creates
  CUSTOMER ||--o{ POINTS_LINE : earns
  WORK_ORDER |o--o{ POINTS_LINE : "adds or uses"
  WORK_ORDER ||--o{ PHOTO : "pictured in"
```

## Tables

### User
| Field | Type | Notes |
|---|---|---|
| id | string, PK | `s1` |
| name | string | Unique among active users |
| username | string, unique | Lowercase, 3-24 chars of `a-z 0-9 . _ -` |
| pwHash | string | Demo digest of `salt|password`. **Not a password hash** — see [SECURITY.md](SECURITY.md) H1 |
| salt | string | Per-user, regenerated on every password change |
| role | enum | `owner`, `manager`, `advisor`, `technician` |
| active | boolean | Users are deactivated, never deleted |

### Customer
| Field | Type | Notes |
|---|---|---|
| id | string, PK | `c1` |
| type | enum | `person` (default) or `company` (since v9) |
| name | string | The person's name, or the company name |
| contacts | `{name, phone}[]` | Since v10 (round 6, owner answer E). 1 to 5 people who bring the car: a family, a company's drivers. `contacts[0]` is the main one (lists, panel, quote, Send quote). A person's first contact has no name (it is the customer); a company's first contact name is its contact person, shown as "ABC Logistics Pte Ltd (Mr Lim)". Every contact needs a phone, kept as typed; one number can't be on the same customer twice. The same number on two customers is allowed with a warning (press Save again), compared by digits and without the country code. Check-in and the customer list find the customer by any contact's name or number. Replaced `phones` and `contact` (v9), which replaced `phone` (v8) |
| address | string | Optional, up to 200 characters, `""` when none (round 6 fixes, owner 2026-12-23). Printed under the name on the receipt or invoice; a tax invoice over $1,000 incl. GST with none warns on screen (IRAS). Added as `""` by the v10 upgrade to every customer without one; one already there is kept. Not shown or asked for while `INVOICE_RULES.custAddress` is off, and never removed |
| tier | string | One of `settings.lists.tiers`; a new customer gets the first entry |
| vehicles | Vehicle[] | Nested in the demo. Its own table in production |

### Vehicle
| Field | Type | Notes |
|---|---|---|
| id | string, PK | `v1` |
| customer_id | FK → Customer | |
| plate | string, unique | Stored in uppercase |
| model | string | Make, model and year |
| chassis | string | Chassis no., optional (since v9). Stored in uppercase, letters, digits and dashes, up to 30 (not only 17-character VINs). Unique when set, compared without spaces and dashes (round 6); searchable; shown on the car and the job sheet |
| color | string, optional | Paint colour as `#RRGGBB`, for the 3D car. Can be suggested from the photo, which the user confirms. Every car is drawn as the same model, so the paint, plate and photo are what tell cars apart; a swatch colour is shown by name ("Red"), anything else as "Custom colour" |
| photo | string, optional | A data URL, resized to 360px before saving |
| service | map, optional | Keyed by service-schedule item: `{at, km, saved, by}` for work done before the car came here or elsewhere, or `{na:true}` for a part this car does not have (a timing chain, say) |

### Work order
| Field | Type | Notes |
|---|---|---|
| id | string, PK | The shop's prefix plus the next number: `WO-1048` by default. See `settings.numbering`. A number already used is skipped, so changing the prefix back never issues a duplicate |
| customer_id | FK → Customer | |
| vehicle_id | FK → Vehicle | |
| advisor_id | FK → User | |
| technician_id | FK → User | Must be an active technician |
| stage | enum | `reception`, `pre-inspection`, `quotation`, `in-service`, `awaiting-payment`, `completed`, `declined` |
| quote_status | enum | `draft`, `sent`, `approved`, `rejected` |
| quoteSentAt, quoteSentBy, quoteSentVia | datetime, FK → User, string, optional | Set by Send quote (round 6): when, who, and how ("on WhatsApp to 9123 4567", "as a printed or PDF copy", "in person or by phone"). The quote is valid for `quoteValidDays` from `quoteSentAt` (older jobs: from `stage_since`); a sent quote past that shows "Expired on …", and approving it asks first |
| mileage | int | Can't be lower than the vehicle's last recorded mileage |
| complaint | string | |
| discount | money | ≤ subtotal. Advisors ≤ 10% |
| work_done | boolean | Kept for history; the stage is what moves |
| created_at | datetime | |
| stage_since | datetime | When it entered the current stage. Drives the stalled-job warnings |
| inspection | InspectionItem[] | A copy of the checklist as it stood at check-in |
| items | OrderItem[] | |
| payment | Payment or null | |
| log | ActivityLog[] | System-written, not editable |
| remarks | JobNote[] | Written by staff, shared with everyone on the job |
| photos | `{id, kind, item, by, at}[]` | Refs only (since v9): `kind` is `checkin` (up to 8 a job) or `inspection` (`item` = checklist index, up to 3 an item). The pictures are in the device's photo store (see Photo) |
| inspDoneAt, inspDoneBy | datetime, FK → User | Set by Finish inspection (since v9). From then on no status, note or photo of the inspection can change, checked in every save path and against the stored copy (another tab) |

### Inspection item
| Field | Type | Notes |
|---|---|---|
| name | string | Copied from `settings.lists.inspection` at check-in, so editing the checklist never alters a job already under way |
| status | enum | `unchecked`, `good`, `attention`, `problem` |
| note | string | |
| noPhoto | `{reason, by, at}`, optional | An Attention or Problem item finished without a photo: an owner or manager gave the reason (since v9) |

### Order item
| Field | Type | Notes |
|---|---|---|
| id | string, PK | |
| type | enum | `part`, `labor` |
| sku | FK → Part | Parts only |
| name | string | |
| qty | int | ≥ 1 |
| price | money | **Copied** from the part or service when added |
| cost | money | **Copied** from the part or service when added. A part line whose cost is not above 0 has no cost yet: its job shows "Profit not available yet", and gross profit and margin (dashboard, analysis, Reports, the services and parts mix) leave that job out and say how many they left out. Revenue still counts it. Labour at cost 0 is a real cost of nothing and is counted. Read-time rule only; nothing extra is stored |
| approved | boolean | False until the customer approves. Extra work added in service starts as false |
| by | FK → User | Who added the line |
| service | FK → Service | Labour only, and only when picked from the price list. A pointer for reporting; the name, price and cost beside it are the copies that count. Absent on free-text labour |
| needsPrice | boolean | Set when a technician describes work themselves and cannot price it, or when a part with no price yet (price 0) is quoted. Blocks sending the quote, approving the quote or extra work, and taking payment until someone who sees prices sets one. The printed quotation shows "Price to follow" for it and "N items still to price" in place of a total; the jobs list says "Needs pricing". Never set when the line came from the service list, because that already carries a price. Stored only when true on part lines |
| finding | int | The index of the inspection point this line answers, stamped when the line is raised from a finding. Explicit rather than matched on wording, so renaming the line does not break the link |
| other | boolean, optional | "Others (not in the list)" (since v9): its own name, price and optional cost; a part has `sku: ""`, takes no stock and is not added to the parts list. Shown as "Part · other" or "Labor · other" |
| listPrice | money or null | The list price when the line was added (null for Others or an unpriced item). "list $X" shows beside the price when it is above 0 and differs |
| priceBy, priceAt | FK → User, datetime | Who typed or changed the line's price, and when. A change from the list is also in Activity |
| remarks | string | Up to 200 characters, shown under the line and on the printed quote |

### Payment
| Field | Type | Notes |
|---|---|---|
| amount | money | Total at the time of payment |
| net, tax, taxRate | money, money, percent | As charged (since v9). Paid bills keep their tax rate, so a later rate change does not rewrite them. For a bill paid before v9 the upgrade works the rate out from what was paid (305.20 on 280 net is 9%), or takes the workshop's rate if it can't; the demo's paid jobs get 0 |
| taxLabel, gstNo | string, string | As at payment (round 6 fixes, K): the tax name ("GST") and the workshop's GST registration no. (`""` if none was set). The receipt prints these, not today's settings. A bill paid before they were kept has neither and reads today's. A `gstNo` of `""` counts as not set and reads today's too, so once the number is set that bill prints as a tax invoice with it (Accountant ruling 2026-12-23); a stored number always wins, and nothing is written back to the bill. "Tax invoice" only when the bill's rate is above 0 and its `gstNo` (or today's, if not kept or `""`) is filled |
| points | `{pts, valueCents, amount}`, optional | Points used on this bill and the point value then. `amount` lowers the amount before tax, like the discount |
| method | string | One of `settings.lists.payment` |
| settled | boolean | Whether the money has actually arrived. Absent on records created before this existed, which count as settled |
| settled_at | datetime | When it was confirmed received |
| paid_at | datetime | |

### Activity log
| Field | Type | Notes |
|---|---|---|
| t | datetime | |
| x | string | What happened |
| by | FK → User | Who did it |

### Job note
| Field | Type | Notes |
|---|---|---|
| id | string, PK | |
| by | FK → User | |
| at | datetime | |
| text | string | ≤ 500 characters, escaped on render |

### Part
| Field | Type | Notes |
|---|---|---|
| sku | string, PK | Stored in uppercase, unique |
| name | string | |
| category | string | One of `settings.lists.categories` |
| stock | int | On hand |
| reserved | int | Held for approved open jobs |
| reorder | int | Low stock when available ≤ reorder, once the part has been counted |
| counted | boolean, optional | Round 6 (QA #11): set by Adjust stock and by Add part (its opening stock is a count). A part also counts as counted once it has stock, a reservation or any stock movement. Until then it shows "Not counted yet", never "Reorder", and Insights suggests nothing for it |
| cost | money | Owners and managers only. 0 means no cost yet: shown as "No cost yet", and a purchase order line for it is not counted as free. Saving a price without a cost is allowed, with a warning that profit on jobs with the part will not show until it has one |
| price | money | Selling price. 0 means no price yet (a new workshop's basic parts list starts this way): shown as "No price yet", and quoting the part adds a `needsPrice` line |
| supplier | FK → Supplier | |
| image | string | Optional photo as a data URL, resized to 200px before saving |
| zone | string, optional | Which area of the car the part is filed under on the car view. Absent means it is worked out from the name, then the category; `none` means it fits no one area |

### Service schedule item
How often a wear part is due, for the car view's Service life. Lives in
`settings.schedule` like the labour price list does.

| Field | Type | Notes |
|---|---|---|
| id | string, PK | `sc1` |
| name | string | Unique within the shop, case-insensitively |
| zone | string | The area of the car it belongs to |
| part | string | Which part of the 3D car it is (`oil`, `pads`, `tyres`, …, from `CAR_PARTS`), so picking the item lights that part and says where it is. `""` means somewhere in its area. An item saved before this field existed takes its default's part |
| km | int | Due after this distance. 0 means distance does not count |
| months | int | Due after this time. 0 means time does not count. At least one of the two is set |
| check | boolean | Replaced on condition, not on a date: the interval is a usual life, and past it the car view says to check the part rather than calling it overdue |
| parts | SKU[] | A job with one of these parts on it counts as doing the item |
| services | Service id[] | Likewise for labour from the price list. A service removed from the price list stays linked, so past jobs that used it still count |

### Supplier
| Field | Type |
|---|---|
| id | string, PK |
| name | string |
| phone | string |

### Service
The shop's labour price list. A workshop made with **Create your workshop** gets the
demo's service names with `price` 0 and `cost` 0 (no price yet); quoting one adds a
line with `needsPrice`, like a part with no price. No field was added. In the demo it lives in `settings.services`
rather than as its own table, because it is a shop setting; in production it is
a table (see [SUPABASE_PLAN.md](SUPABASE_PLAN.md)).

| Field | Type | Notes |
|---|---|---|
| id | string, PK | |
| name | string | Unique within the shop, case-insensitively |
| price | money | What the customer is charged |
| cost | money | What the work costs the shop. Zero is allowed, and makes the margin read high |

An order item points at a service with `service`, but copies its name, price and
cost. **Removing or repricing a service never changes a job already quoted** —
and because of that, removing one is a plain delete here rather than the
"still in use" refusal that protects suppliers.

### Purchase order
| Field | Type | Notes |
|---|---|---|
| id | string, PK | `PO-202`, sequential from `nextPO` |
| supplier_id | FK → Supplier | |
| status | enum | `ordered`, `received` |
| items | `{sku, qty, cost}[]` | Duplicate SKUs are merged |
| io | string | The supplier's invoice (IO) number, optional, typed beside Receive (since v9) |
| created_at, received_at | datetime | |

### Stock movement
| Field | Type | Notes |
|---|---|---|
| id | string, PK | |
| sku | FK → Part | |
| qty | int | Positive = in, negative = out |
| type | enum | `receive`, `sale`, `adjust` |
| ref | string | Work order or PO number |
| reason | string | For adjustments, one of `settings.lists.adjustReasons`; `opening stock` or `stock in` for stock added in Inventory → Add part |
| io | string | Supplier invoice (IO) number, optional, ≤40 characters (since v9). Older rows have none and show "—" |
| by | FK → User | |
| at | datetime | |

### Follow-up
| Field | Type | Notes |
|---|---|---|
| id | string, PK | |
| customer_id | FK → Customer | |
| type | enum | `service-due`, `inspection-finding`, `declined-quote` (raised by the app), `custom` (added by hand from the customer page: an insurance or road tax renewal, a promised call). The seed's `insurance` and `road-tax` rows are older hand-made ones |
| by | FK → User, optional | Who added a `custom` follow-up |
| text | string | |
| due_at | datetime | |
| source_order_id | FK → Work order, nullable | |
| status | enum | `open`, `done` |

### Points line (since v9)
| Field | Type | Notes |
|---|---|---|
| id | string, PK | `pt…` |
| customerId | FK → Customer | |
| orderId | FK → Work order | At most one `checkin` and one `claim` line per job |
| pts | int, not 0 | + at check-in, − when used |
| kind | enum | `checkin`, `claim` |
| valueCents | int or null | The point value at the time (claims only) |
| by, at | FK → User, datetime | |

Stored as `DB.points`. The balance is the sum of a customer's lines, never a stored total.

### Photo (since v9, on the device)
Kept in IndexedDB (`nexauto_photos` plus the copy's suffix, store `photos`), never in localStorage: `{id, orderId, kind, item, blob, w, h, bytes, by, at, synced:false}`. Longest side 1024 px, JPEG 0.7, then 0.55; refused above 400 KB. The job holds only the ids. Photos are not in any export or backup: they live on that device and browser until the online database is connected. Create workshop, Load the demo, Clear and Reset empty the store; at load, photos older than 10 minutes whose job is not in the workshop are removed.

## Data rules

1. **Price snapshot.** Order items copy price and cost when added, so history never changes when a part's price does.
2. **Derived money.** Subtotal, total, profit and margin are calculated from the lines, never stored.
3. **Stock ledger.** Every change to `Part.stock` writes a `StockMovement`.
4. **Soft delete.** Users are deactivated, not deleted.
5. **Uniqueness.** Every customer phone number (by digits), vehicle plate, chassis no. (when set), part SKU, and active user name must each be unique. One part name may come from two suppliers: each is its own line (SKU), with its own stock and cost; the same name from the same supplier is refused.
6. **Sequential IDs.** Work order and PO numbers come from counters that survive reloads.
7. **Checklist snapshot.** A job copies the inspection checklist when it is created, for the same reason item prices are copied: editing the template must not rewrite history.
8. **Unpriced lines block the quote.** Anything flagged `needsPrice` stops `doSendQuote`, so a customer never receives a quote with a zero line in it.
9. **A finding is answered by a link, not by wording.** `answersFinding()` checks the `finding` index first and falls back to a name match, so a line renamed beyond recognition still counts and the follow-up is not raised.
10. **A quoted line keeps its own price.** A labour line copies the service's
    name, price and cost at the moment it is added, and keeps `service` as a
    pointer back. Repricing or deleting a service never rewrites a job that was
    already quoted.
11. **Profit is worked out before tax.** `totals()` returns `net` (subtotal less
    discount) and `total` (`net` plus tax). Margin and profit use `net` — the tax
    was never the shop's money.
13. **Revenue is before tax (since v9).** Revenue on the dashboard, trend, team and Reports is `net` (after discount and points, before GST); "GST collected" is shown on its own when the shop charges tax. With tax 0 nothing changes.
14. **Points** lower `net` before tax, like the discount, and do not count against the advisor's discount cap. Nothing is added or used unless `settings.points.on` and both values are set.
12. **Revenue means money received.** Anything with `payment.settled === false` is excluded from the dashboard and every report until it is confirmed. A missing `settled` counts as settled.
11. **A new workshop is a different shape of the same object.** `blankShop()` builds one with a single owner, no jobs or customers, counters from 1001, and optionally the sample catalogue at zero stock.
12. **Service life is derived, never stored.** The share used is worked out on every view from the jobs, their mileage and dates, the schedule and the car's own records. Changing the schedule changes every car at once.

### Settings

`DB.settings` holds everything a shop can change, so the same code runs a
different workshop without edits:

| Field | Type | Notes |
|---|---|---|
| appName | string | Shown on sign-in, in the sidebar and in the browser tab |
| color | string or null | Brand colour; every other shade is derived from it |
| shop | `{address, phone, regNo, quoteTerms, reportNote}` | Printed on the quotation and health report. `regNo` is the business registration no. (UEN), printed as typed; the GST no. is `money.gstNo`. `quoteTerms` and `reportNote` fall back to `DEFAULT_PAPERWORK` until the shop writes its own; blank leaves them off |
| numbering | `{order, po}`, optional | Prefixes for job and purchase-order numbers, up to 8 letters, digits, dashes or slashes. Falls back to `DEFAULT_NUMBERING` (`WO-`, `PO-`). The next numbers are `nextWO` and `nextPO` |
| money | `{currency, taxLabel, taxRate, dialCode, gstNo}` | Falls back to `DEFAULT_MONEY`. `dialCode` (since v0.31.4, optional, default `+65`) is the workshop's own country code: a phone number matches with or without it. `gstNo` (round 6 fixes, optional, up to 20 characters): the GST registration no.; Money and quotes refuses a `taxRate` above 0 while it is empty. A workshop that already charged tax before keeps its rate; its bills print as receipts until the number is set, then as tax invoices, bills paid before included |
| points | `{on, perCheckin, valueCents}` | Since v9. Off and unset by default (`{on:false, perCheckin:null, valueCents:null}`); Settings → Money and quotes refuses "on" while either value is empty. Needs `config` |
| ownShop | boolean, optional | Set by Create your workshop (since v0.31.4). Such a workshop is never treated as the demo, even if a demo username and password work in it. Absent in the demo and in workshops made before it |
| lists | `{inspection, payment, categories, adjustReasons, tiers, followUps}` | Each an ordered array of strings, each editable in Settings → Lists. `followUps` are the reasons offered when a follow-up is added by hand |
| services | Service[] | The labour price list. An empty array is a real answer |
| schedule | Schedule item[] | The service schedule. Falls back to `DEFAULT_SCHEDULE` when absent |
| timings | object | All 19 numbers in Settings → Timing: follow-ups, stalled jobs, stock planning and cover, sign-in policy, discount cap, quote validity, service-life warning, old mileage, lapsed regulars. Any value left unset falls back to `DEFAULT_TIMINGS` |
| perms | `{role: {flag: boolean}}` | Overrides on the shipped permission table. Only non-owner roles are stored; the owner row is forced on in code |
| areaWords | `[area, word[]][]`, optional | Which words and phrases file a checklist point, part or service under an area of the car, edited in Settings → Lists → Areas of the car. Plain words, not patterns: each matches whole, plural or not, in any language (words in a script without spaces, such as Chinese, match anywhere). When several areas match, the longest word wins, so "brake light" is a lamp and "check engine light" the engine; on a tie the area listed first wins. Falls back to `DEFAULT_AREA_WORDS` |

Nothing a company might want different is fixed in code; the `DEFAULT_*`
constants are only the starting values. In Supabase they become the
`platform_defaults` table, copied into each new company's settings — see
[SUPABASE_PLAN.md](SUPABASE_PLAN.md) §4.

## Storage (demo)

Everything is saved as one JSON object in browser storage under `nexauto_demo_v10`
(plus `_uat` or `_dev` in those copies). Photos are not in it: they are in IndexedDB.
The session, sign-in lockouts and the optional AI key live under their own keys —
see [ARCHITECTURE.md](ARCHITECTURE.md).

**Changing the shape upgrades in place, it never reseeds (since v9).** On load the
app reads the v9 key; if it is missing it reads the v8 key, runs `upgrade8to9`
and saves the result under v9. `upgrade8to9` works on a copy and only fills what
is missing (`phones` from `phone`, `type`, `contact`, `chassis`, `settings.points`,
`DB.points`, `photos`), so running it twice changes nothing; it never touches
items, prices, discounts, payments, stock or movements. It also runs on every v9
load. The v8 copy is left untouched as the rollback copy for the round-4 build;
changes made on v9 are not carried back. If the v9 save fails (storage full), the
upgraded data stays in memory and the message says the old copy uses space; an owner
can remove it in Settings → General, which writes the v9 copy and reads it back before
the old copy goes (and puts it back if that fails). A v9 copy that cannot be read falls
back to the old copy, with a notice.

**v9 → v10 (round 6), the same pattern.** On load the app reads the v10 key; if it is
missing it reads the v9 key, else the v8 key, runs `upgrade9to10` (which runs
`upgrade8to9` first) and saves the result under v10. A customer's `phones` become
`contacts` (`phones[0]` with a company's `contact` as its name), and `phones` and
`contact` are dropped; every customer gets `address` (`""` when it has none; one already
there is kept); nothing else changes. It only fills what is missing, so it is
safe twice and on every v10 load. The v9 and v8 copies are never written: they are the
rollback copies for the round-5 and round-4 builds. "Remove the old copy" removes both,
only after the v10 copy is written and read back; if that fails it puts them back and
never removes the newest save. A v10 copy that cannot be read falls back to the v9 copy
(else v8), with a notice. Fixture: `tests/fixtures/v9-ad99e12d.json`, a real v9 save made
by the round-5 build.

Only when no key holds data is the demo built.

## Production changes

The full schema, with every table above and where each demo field goes, is in
[SUPABASE_PLAN.md](SUPABASE_PLAN.md) §3. In short:

- Every table carries `shop_id`, and each company is separate: its own staff, settings and data.
- `Vehicle` becomes its own table; car photos and part photos move to file storage, a folder per company.
- `Invoice` arrives with several `Payment` rows per order, for deposits, partial payments and refunds.
- Stock reservation, payment and receiving run inside database transactions, so two tablets can't oversell.
- Move `settings` to a `shop_settings` row per shop, and the lists to their own lookup tables so they can be referenced rather than copied as strings.

## Shop settings

Everything under `settings` is what one workshop decides for itself. The same
code runs a different shop by changing only this object.

| Field | Shape | Notes |
|---|---|---|
| appName | string | Sign-in page, sidebar, browser tab and every document |
| color | string | Brand colour; everything else is derived from it |
| shop | `{address, phone, regNo, quoteTerms, reportNote}` | Printed under the name on quotations and job sheets; the terms close the quotation (its validity line is always added), the note closes the health report. A blank field is left off rather than printed empty |
| numbering | `{order, po}` | Prefixes for new job and PO numbers |
| areaWords | `[area, word[]][]` | The words that put things in each area of the car view |
| money | `{currency, taxLabel, taxRate, dialCode}` | `taxRate` is a percentage and defaults to **0**, which removes the tax line entirely. `dialCode` is the country code phone numbers are matched with, `+65` unless set |
| points | `{on, perCheckin, valueCents}` | Points per check-in and the value of 1 point in cents; off and unset until the shop sets both |
| services | `[{id, name, price, cost}]` | The labour price list. An **empty array is a real answer** — unlike the other lists it does not fall back to the defaults, because a shop is allowed to sell no fixed services |
| lists | `{inspection, payment, categories, adjustReasons, tiers, followUps}` | Falls back to the defaults when empty |
| timings | numbers | Includes `discountCap` (percent an advisor may give) and `quoteValidDays` |
| perms | `{role: {flag: bool}}` | Merged over `BASE_PERMS`; the owner row is forced on |

