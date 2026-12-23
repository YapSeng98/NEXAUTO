# Architecture

## Current demo

```mermaid
flowchart LR
  U["Browser"] --> APP["index.html<br/>UI + logic + auth"]
  APP --> LS[("Browser storage<br/>nexauto_demo_v10")]
  APP -. "optional, visitor's own key" .-> AI["Anthropic API"]
  APP -. "SRI-pinned" .-> CDN["Chart.js"]
  APP -. "SRI-pinned, fetched on first visit to Car view" .-> TJS["three.js r149"]
```

- A single self-contained HTML file, hosted on GitHub Pages. No build step, no
  dependencies at runtime beyond one pinned CDN script.
- Rendering is plain JavaScript string templates. No framework, no virtual DOM —
  every view re-renders its whole container from `DB`.
- Actions go through one document-level click handler keyed on `data-action`.
  Change and input events have their own delegated handlers.
- Role gating sets `data-can-*` flags on `<html>`; CSS hides elements marked
  `data-cost`, `data-price`, `data-revenue`, `data-purchase`, `data-staff`,
  `data-edit`, `data-checkin`, `data-config` and `data-suppliers`. **This hides, it does not
  withhold** — see [SECURITY.md](SECURITY.md) C1.
- Everything a shop can configure lives in `DB.settings`, so the same code drives
  a different workshop's lists, timings, permissions and name.
- **Layer order matters and is not obvious.** The sign-in screen is `z-index:60`,
  modals `70`, toasts `80`, the job panel `31`. A modal below the sign-in screen
  is open, focusable and invisible — which happened, and which no jsdom test can
  see, because jsdom does not paint.
- **A hidden card still holds its grid track.** Role gating is CSS, so a card
  the role may not see is `display:none` — but `.grid-2` had already reserved
  two columns, leaving the survivor at 55% width with dead space beside it. That
  is what a technician's dashboard looked like. Cards that a role cannot use are
  now left out of the markup, and a `.grid-2` holding one card spans the row.
  **Gating a grid child with CSS alone is a layout bug waiting to happen.**
- **Source order matters too.** The stylesheet is one long block with no
  cascade layers, so a rule only wins over an equally specific one by coming
  later. A media query adds no specificity — so the phone touch-target block
  sits at the very end, after `.icon-btn` and `.link-btn`. Put it where the
  other `max-width:767px` rules are and it silently does nothing.

### Why it is built this way

The constraint is a static host with no server. That rules out sessions,
server-rendered pages and any secret the app itself holds. What remains is a
single document that owns its own state, which is why `DB` is one object, why
saving is one `JSON.stringify`, and why every render is a full redraw of a
container rather than a diff. At this size that is simpler and fast enough; it
is also why the app stops being viable the moment more than one person needs to
see the same data. The backend that fixes that is in
[SUPABASE_PLAN.md](SUPABASE_PLAN.md).

### Code map (`index.html`)

| Section | Contents |
|---|---|
| Constants | `STAGES`, `BASE_PERMS`, `PERM_DEFS`, `DEFAULT_LISTS`, `LIST_DEFS`, `DEFAULT_TIMINGS`, `DEFAULT_SERVICES`, `DEFAULT_SCHEDULE`, `DEFAULT_AREA_WORDS`, `DEFAULT_PAPERWORK`, `DEFAULT_NUMBERING`, `DEFAULT_MONEY`, `THEMES`, `NAV`, `ICON` |
| Credentials | `digest()`, `setPassword()`, `checkPassword()` — demo-grade, see SECURITY.md H1 |
| `seed()` / `buildHistory()` | Demo data, including six months of deterministic history |
| Storage | `save()`, versioned load, `KEY` / `DB.v` |
| Session | `readSession()`, `writeSession()`, lockout counters |
| First run | `blankShop()`, `modalSetupShop()` — a workshop that is not the demo, created from the sign-in page |
| Settings | `listOf()`, `timing()`, `appName()`, `checklist()`, `perms()`, `services()`, `moneyCfg()`, `taxRate()`, `shopField()`, `paperText()`, `numPrefix()`, `nextNumber()`, `areaWords()` — every shop-configurable value, including the role matrix and the labour price list |
| Helpers | `can()`, `me()`, `isMine()`, `totals()`, `avail()`, `reserve()`, `move()`, `log()`, `answersFinding()`, `isSettled()`, `owedOrders()` |
| Insights engine | `jobStatus()`, `attentionList()`, `owedCardHTML()`, `reorderPlan()`, `customerStats()` |
| Dashboard analysis | `analysisHTML()` builds it for the period in `state.dashRange`: `dashBuckets()`, `dashStats()` (one pass per window over the jobs this person may see, from `dashPool()`), `dashDelta()` against the period before, `sparkHTML()`, `columnsHTML()`, `meterRow()`, and the cards `trendCardHTML`, `flowCardHTML`, `mixCardHTML`, `teamCardHTML`, `dueCardHTML` (via `fleetDue()`, service life over every car), `customersCardHTML`, `busyCardHTML`. Plain HTML and SVG, no chart library, so it renders in the test browser too |
| Dashboard hero | `heroHTML()` — the day's headline, the **On track** gauge (`gaugeHTML()`), the cars in the workshop with their step (`stepsHTML()`), and the car on show (`heroPick()`: the job waiting longest in its step). `hero3Mount()`, `hero3Init()`, `hero3Sync()`, `hero3Frame()` draw that car with `car3Build()` in its own scene, only on a screen 900px or wider that is not saving data, and only while the dashboard is showing. `loadThree()` fetches three.js once for whichever page asks first |
| Views | `renderDashboard`, `renderOrders`, `renderInventory`, `renderCustomers`, `renderReports`, `renderInsights`, `renderSettings` |
| Order panel | `renderOrderPanel`, `orderOverview`, `orderInspection`, `orderItems`, `orderNotes`, `orderActions` |
| Quote document | `quoteDocHTML()`, `previewQuote()`, `openDoc()` — priced for advisors, a job sheet for technicians |
| AI panel | `aiContext()`, `askClaude()` — off unless the visitor supplies a key |
| Car view: logic | `zoneOfText()` (the shop's area words, longest match wins, via `areaMatchers()`), `partZone()`, `lineZone()` — which area of the car a checklist point, part or quote line belongs to; `CAR_PARTS`, `partOf()` — which part of the model a schedule item is; `serviceLife(v, lite)`; `lifeOrder()` — most urgent first; `carContext()` — which car is on the stage; `carReading()` |
| Car view: page | `renderCar()`, `carListHTML()`, `carDetailHTML()` (an area), `carItemHTML()` (one schedule item), `lifeRowHTML()`, `lifeItemHTML()`, `lifeQuoteable()`, `healthReportHTML()`, `modalVehicle()`, `photoColor()`, `modalLifeRecord()` |
| Car view: 3D | `car3Load()` fetches three.js; `car3Build()` makes the one car model from `CAR_BODIES.sedan`, lofting the body and glasshouse and tagging each maintainable part's meshes (`tag()`); `car3PartMeshes()` and `car3PartSpot()` find a part and where to look at it; `car3Repaint()` changes the paint without rebuilding — the model is built once per page, after the page has painted; `lamp()` lays each lamp on the bodywork by casting rays round its corner; `car3Grille()` draws the grille mesh; `car3Sync()` paints it from the reading, and for a picked item swaps that part onto lit copies of its materials; `lifeItemAt()` turns a tap on a part into its item; `car3Frame()` draws only while something moves |
| Actions | `doStartInsp`, `doFinishInsp`, `doSendQuote`, `doApprove`, `doApproveExtra`, `doDecline`, `doWorkDone` |
| Modals | Check-in, edit job, customer, vehicle, part, labor, price item, payment, stock adjust, PO, supplier, service, shop details (with the paperwork wording), numbering, area words, follow-up, money rules, user, list item, timings, app name, API key |
| Events | Click, change, input and keydown delegation |

### Storage layout

Development and UAT add `_dev` or `_uat` to every key except the theme, because
all three copies share one web address and so one browser storage — see
[RELEASES.md](RELEASES.md).

| Key | Holds | Survives |
|---|---|---|
| `nexauto_demo_v10` | The entire database: staff, customers (with their contacts), orders, parts, movements, points, settings (since round 6) | Upgraded in place when the shape changes, never reseeded |
| `nexauto_demo_v9` | The round-5 copy, read once and upgraded to v10, then left untouched as the rollback copy. If a tab still on the round-5 build writes it, the new build says "An older version is open in another tab. Close it." (round 6 fixes) | Until an owner removes it (Settings → General) |
| `nexauto_demo_v8` | The round-4 copy, read once (when there is no v9 copy) and upgraded to v10, then left untouched | Until an owner removes it (Settings → General) |
| IndexedDB `nexauto_photos` | Check-in and inspection photos (1024 px JPEG, ≤400 KB each); jobs keep only their ids | Until removed, the workshop is replaced, or the browser's data is cleared |
| `nexauto_session` | `{userId, at, remember}` — in `localStorage` if "keep me signed in", else `sessionStorage` | 12 hours by default, configurable |
| `nexauto_lockouts` | Failed sign-in counters per username | Until cleared or expired |
| `nexauto_ai_key` | The visitor's own Anthropic key, if they added one | Until disconnected |
| `nexauto_theme` | `light`, `dark` or `system` — this device's own choice, read by a two-line script in `<head>` before the page paints. Not workshop data, so it never goes to the server | Until changed |

**Bump `KEY` and `DB.v` together whenever the seed gains a field that the code
cannot do without.** A field that is optional and falls back when absent needs
no bump, and must not get one, because a bump wipes every returning visitor's
data. The customer's `address`, the payment's `taxLabel` and `gstNo`, and
`settings.money.gstNo` (round 6 fixes) are of that kind: the v10 upgrade fills
`address` with `""`, and a bill without the other two reads today's settings. The car view's fields are all of that kind: `settings.schedule` falls back
to the default schedule (and an item's `part` to its default's), `settings.areaWords`,
`.numbering` and the paperwork wording fall back to their defaults, and a
vehicle's `color`, `photo` and `service` and a part's `zone` are left out when
missing. An old `body` on a vehicle is ignored and dropped on its next save.

The app reseeds only when the version differs, so leaving a required field
without a bump means returning visitors silently keep an older shape — which happened once already and is
recorded in [TEST_REPORT.md](TEST_REPORT.md).

### Stylesheet layers

The stylesheet is one block with no cascade layers, so visual passes are
**appended at the end** and win on source order: the base rules, then the v0.9
refresh, then the phone touch-target block, then the v0.25 visual pass, the
v0.26 layout pass, the v0.27 car view, and last the **v0.31 studio** layer:
frosted glass panels (`--glass`, `--glass-line`), large light numbers, pill
buttons, the pill navigation across the top from 1100px wide, and the dashboard
hero, a pale grey studio in light and a dark one in dark (its colours are the
`--hero-*` tokens). Under 640px wide every table in a page turns into one card
per row, its cells labelled from their column headings by `labelTables()`. Editing a base rule to change an
appearance usually means a later layer is already overriding it — add to the
last layer instead. The hero's class is `dash-hero`, not `hero`: the
"Revenue today" tile is already `kpi hero`, and a shared name gave it the hero's
grid.

### Two traps in the test suite

- **Every check builds a jsdom window, and nothing closed them.** They stayed
  alive with their timers, so the suite's memory grew with the suite and Node
  died of heap exhaustion at around 600 checks. `T()` now closes any window a
  check opened. Windows built at section scope are shared by that section's
  checks, so they survive the check — and used to survive the whole run, which
  put the suite back over the limit at about 680 checks. `S()` now closes them
  when the next section starts. jsdom still keeps about half a megabyte of every
  window after it is closed — forcing garbage collection does not free it — so
  the full run peaks near 5 GB and `npm test` allows 8 GB. That only moves the
  cliff; the lasting fix is running the sections in more than one process.
- **The suite must not repeat the storage key.** It reads `KEY` out of
  `index.html`. Writing `nexauto_demo_v7` into `suite.js` meant a seed bump broke
  every test at once, for a reason that looked nothing like the cause.

## Production target

```mermaid
flowchart TD
  subgraph Clients
    A["Staff app<br/>phone + laptop"]
    B["Customer page<br/>approve quote, book"]
    C["WhatsApp / SMS"]
  end
  A --> G
  B --> G
  C --> G
  G["API gateway<br/>login, role check, field filter"] --> S
  subgraph S["Core services"]
    O["Orders"]
    I["Inventory"]
    CU["Customers"]
    BI["Billing"]
    RE["Reports"]
    US["Users and roles"]
  end
  S --> DB[("PostgreSQL<br/>shop_id on every table")]
  S --> FS[("File storage<br/>photos, PDFs")]
  S --> W["Job worker<br/>reminders, nightly reports"]
```

For many branches and many users at once — the CDN and load balancer in front,
the connection pooler, standby and read replica behind, offline mode on the
workshop floor, and what happens when the database or the network fails — see
[SCALE.md](SCALE.md). It also records the demo's measured limit: browser storage
fills at about 3,000–4,000 jobs.

### Priorities for going live

1. **Server-side permissions.** Filter rows and strip cost, profit and revenue
   fields before responding. The AI panel already does this client-side and is
   the shape to copy.
2. **Transactional stock reservation.** Wrap approval in a database transaction
   with row locks on parts.
3. **Data model changes.** Many companies, each separate — see
   [SUPABASE_PLAN.md](SUPABASE_PLAN.md) §0 for the decisions and §3 for every
   table. A separate Vehicle table, `shop_id` everywhere, and Invoice with
   multiple payments — the `settled` flag on a single payment is the demo-sized
   version of accounts receivable, and a real one needs part-payments and an
   allocation table.
4. **Billing.** Invoice numbering, GST, deposits, partial payments and PDFs.
5. **An API key that is not in the browser.** An Edge Function holding one key
   replaces the bring-your-own-key AI panel.
