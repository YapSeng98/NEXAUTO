# Scale and resilience

How NEXAUTO stays fast when a large company with many branches and many staff
uses it at once, and how it keeps working when part of the system fails.

## The short answer

**The demo has no server, so it has nothing to load-balance.** It is one HTML
file served from a CDN (GitHub Pages), and each browser keeps its own copy of
the data. That is why it is fast, and also why it cannot serve a company: two
tablets never see each other's changes, the data lives and dies with one
browser, and the browser's storage limit caps its size (measured below).

**The production design runs on managed services that are load-balanced
already.** The front end comes from a CDN, which absorbs crowds without any
servers. Supabase's API gateway spreads requests across its API servers. What
a big company needs on top is what this document lists: a connection pooler,
indexes, read replicas, server-side figures, queues for slow work, a standby
database, backups, and an app that keeps working when the network does not.

A load balancer on its own does not stop slowness. In a system like this the
database is nearly always the bottleneck, and the cures for that are pooling,
indexes, replicas, caching and moving heavy work off the request path.

## Measured today

The demo's views timed with its data multiplied, in the simulated browser the
test suite uses (`jsdom`; a real Chrome is faster, so read these as upper
bounds):

| Data | Jobs | Customers | Saved data | First load | Dashboard | Orders | Reports | Insights |
|---|---|---|---|---|---|---|---|---|
| Demo | 306 | 53 | 0.5 MB | 135 ms | 35 ms | 8 ms | 28 ms | 9 ms |
| 10× | 3,060 | 530 | 4.1 MB | 298 ms | 106 ms | 12 ms | 53 ms | 22 ms |
| 30× | 9,180 | 1,590 | about 12 MB | **does not fit** | — | — | — | — |

- **Speed holds up to a few thousand jobs.** The dashboard grows with the
  number of jobs, because it works every figure out in the browser from all of
  them. At ten thousand jobs it would take about a third of a second on each
  refresh. A big company has that many jobs in a week.
- **Browser storage ends it first.** Browsers allow about 5 MB per site. At
  around 3,000–4,000 jobs a save fails. The app warns ("Browser storage is
  full"), but anything after that point is lost on reload. One busy workshop
  reaches that size in a year or two.
- Every change writes the whole data set again. At 4 MB that is still quick,
  but it is the wrong shape for anything shared.

So the demo is right for trying the app and for one small workshop on one
device. Anything bigger needs the server design below.

After the speed pass (v0.31.2) the dashboard's work at 10× data is 28 ms: the
chart and the cars-due list each read the jobs once rather than once per day or
once per car, so the cost grows with the data, not with the data squared. Car
view no longer rebuilds the 3D car for another car or a new colour.

## The target architecture

```mermaid
flowchart TD
  subgraph Devices["Devices at each branch"]
    T["Tablets and phones<br/>in the workshop"]
    L["Laptops<br/>front desk, office"]
    C["Customers<br/>quote link, booking"]
  end
  T & L & C --> CDN["CDN<br/>the app itself, photos<br/>served from the nearest city"]
  T & L & C --> GW["API gateway and load balancer<br/>spreads requests, rate limits,<br/>checks the sign-in token"]
  GW --> API["Data API<br/>stateless, many copies"]
  GW --> AUTH["Sign-in"]
  GW --> RT["Realtime<br/>live job board"]
  GW --> FN["Edge functions<br/>payments, messages, AI"]
  API & RT & FN --> POOL["Connection pooler"]
  POOL --> P[("Database primary<br/>writes")]
  P -. "copies every change" .-> S[("Standby<br/>another zone<br/>takes over if the primary fails")]
  P -. "copies every change" .-> R[("Read replica<br/>reports, dashboard,<br/>exports")]
  P --> Q["Queue"]
  Q --> W["Workers<br/>reminders, e-invoices, PDFs,<br/>nightly service-due list"]
  P --> B[("Backups<br/>daily, and to the minute")]
  FN --> X["Outside services<br/>payment provider, WhatsApp, SMS"]
```

| Layer | What it does for scale | What it does when something breaks |
|---|---|---|
| **CDN** | Serves the app and photos from the nearest city. A crowd of a thousand people opening the app costs the servers nothing | Keeps serving the last good copy of the app |
| **API gateway / load balancer** | Spreads requests across many copies of the API; rate-limits each user and each company | Stops sending to a copy that fails its health check |
| **Data API, sign-in, realtime, edge functions** | Stateless, so more copies are added under load | One copy failing loses nothing; the next request goes to another |
| **Connection pooler** | Thousands of devices share a few hundred database connections | Queues briefly instead of refusing when connections run out |
| **Primary database** | Takes every write | — |
| **Standby** | — | Takes over automatically when the primary fails, in another data centre zone, with no data lost |
| **Read replica** | Carries reports, the dashboard's figures and exports, so a manager running a 12-month report never slows a technician saving an inspection | If it fails, reads go back to the primary |
| **Queue and workers** | Slow work (messages, PDFs, e-invoices, the nightly scan of every car's service life) leaves the request path | Failed jobs retry with back-off; nothing is lost if a provider is down |
| **Backups** | — | Daily copies, and point-in-time recovery to the minute for a mistaken delete or a bad migration |

### Where a load balancer sits

1. **In front of the app:** the CDN. Nothing to run or pay for per server.
2. **In front of the data:** the managed platform's own gateway. Supabase
   already balances across its API servers; there is no balancer for us to set
   up.
3. **Only if NEXAUTO adds its own server** (for example an API for an
   accounting integration): a cloud load balancer over at least two copies in
   two zones, with health checks and autoscaling. The copies must keep no state
   of their own, so any of them can answer any request.

## Sizing a big company

An example to plan against, not a promise: 50 branches, 1,000 staff, 30 jobs a
branch a day.

| Figure | Per day | Per year |
|---|---|---|
| Jobs | 1,500 | about 550,000 |
| Quote lines (≈10 a job) | 15,000 | about 5.5 million |
| Inspection points (≈12 a job) | 18,000 | about 6.5 million |
| Busiest-hour requests (1,000 staff, one action every 5–10 s) | 100–200 a second | — |

A single well-indexed Postgres handles this comfortably: the tables are large
by count, small by bytes, and nearly every query is "this branch's open jobs".
What breaks first, if it is left out, is loading everything into each browser
(the demo's shape) and working figures out on the client.

## When a crowd arrives

| Risk | Design answer |
|---|---|
| Everyone opens the app at 8 am | The app is static on the CDN; sign-in is the only server step |
| Every tablet asks for all jobs | **Never load everything.** Load open jobs, today's work and the settings; page through history on request (50 at a time, by date) |
| A manager runs a big report | Server-side figures (`dashboard_stats(from, to)`, report RPCs) on the read replica; the 6-month dashboard is precomputed each night into a summary table |
| The service-due scan of every car | A nightly worker writes the result to a table; the dashboard reads the table |
| Live job boards on 200 tablets | Realtime subscriptions scoped to one branch, so a change reaches only the screens that show it |
| One company slows the others | Per-company rate limits and a statement timeout on every query. A very large company can move to its own database project, same code |
| Too many database connections | The pooler, in transaction mode |
| Photos from 1,000 phones | Resized on the phone before upload (the demo already resizes to 360 px), stored in object storage, served by the CDN |
| Search on every keystroke | Debounced, and backed by an index (`pg_trgm` for plates and names) |

### Indexes the first big company needs

Every table already carries `shop_id` ([SUPABASE_PLAN.md](SUPABASE_PLAN.md) §3).
Each common question gets an index that starts with it:

```sql
create index on orders (shop_id, stage) where stage not in ('completed','declined');  -- open jobs; add branch_id once branches exist
create index on orders (shop_id, created_at desc);             -- history, check-ins by period
create index on payments (shop_id, paid_at desc);              -- revenue by period
create index on order_items (order_id);                        -- lines of a job
create index on stock_movements (shop_id, sku, at desc);       -- usage for reorder planning
create index on vehicles using gin (plate gin_trgm_ops);       -- plate search
create index on customers using gin (name gin_trgm_ops);       -- name search
create index on follow_ups (shop_id, status, due_at);          -- what is due
```

Row Level Security reads `auth.shop_id()` on every row, so that function is
marked `stable` and called as `(select auth.shop_id())` in policies, which lets
Postgres work it out once per query instead of once per row.

## When something fails

| What fails | What the user sees | Design answer |
|---|---|---|
| **The database primary** | A pause of under a minute or two, then normal | The standby is promoted automatically; the app retries with back-off. Saves carry an idempotency key, so a retried save or payment is applied once |
| **A whole cloud region** | The app shows "working offline" | Restore from backups into another region by a written, rehearsed runbook. Takes hours, so offline mode (below) carries the workshop through it |
| **The workshop's internet** | Nothing stops: jobs, inspections and notes keep saving | **Offline mode**: the app keeps the branch's open jobs on the device, saves changes to a local outbox, and sends them in order when the connection returns. A change the server refuses (another user moved the job on first) is shown to the user to settle, never dropped |
| **A mistaken delete or a bad update** | Data back to a minute before | Point-in-time recovery; the audit log says who did what; records are archived, not deleted |
| **The payment provider** | Payment shows as pending | The provider's webhook settles it when it returns; the job never charges twice |
| **WhatsApp or SMS** | A reminder goes later | The queue retries; the follow-up stays open until sent |
| **Photo storage or the CDN** | Photos missing for a while | Photos are never required to finish a job |
| **A bad release** | — | The app is a static file, so the previous version is one click back; database migrations only add, never break the version before |

The demo already behaves this way in two places: the 3D car says so and the
list still works when three.js cannot load, and a full browser storage warns
instead of failing silently.

## Watching it

- An uptime check on the app and on the API every minute, and a status page
  staff can open when something looks wrong.
- Error tracking in the app, so a script error on one tablet is seen, not
  guessed at.
- The database's slow-query log, read weekly; alerts on response time (95th
  percentile), error rate, database CPU and connections, and replica lag.
- A load test (for example with k6) at the sizing above before the first large
  company goes live, repeated before each big release.
- A target to hold the team to: 99.9% of each month available, and the job
  list answering in under 300 ms for 95 requests in 100.

## What the app has, and what to add

| | Today | To add |
|---|---|---|
| Serving the app | Static file on a CDN | — |
| Shared data | None; each browser has its own copy | The Supabase backend in [SUPABASE_PLAN.md](SUPABASE_PLAN.md) |
| Load balancing | Not needed: no server | Managed by the platform; our own only if we add a server |
| Data size | About 3,000–4,000 jobs before browser storage is full | Paging, server-side figures, nightly summaries |
| Dashboard and reports | Worked out in the browser from every job | `dashboard_stats` and report RPCs on a read replica |
| Database failure | Not applicable | Standby, backups, point-in-time recovery, runbook |
| Network failure | Works, because nothing is shared | Offline mode with an outbox and idempotency keys |
| Monitoring | The test suite | Uptime, error tracking, slow queries, alerts, load tests |

### Order of work

1. The backend with paging from the start: never ship "load the whole company".
2. Indexes above, the pooler, and statement timeouts.
3. Backups with point-in-time recovery, and the standby, before the first
   paying company.
4. Server-side dashboard and report figures; the nightly service-due summary.
5. Offline mode for the workshop floor.
6. Read replica, per-company rate limits, load test — before the first company
   with more than a few branches.
7. Monitoring and the restore runbook, rehearsed once a quarter.

Check the provider's current pricing for which tier includes the standby,
point-in-time recovery and read replicas before signing a large company; on
Supabase these sit above the entry paid tier.
