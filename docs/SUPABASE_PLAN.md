# Supabase migration plan

How NEXAUTO moves from "everything in the browser" to a real backend that many
workshops share, and how each finding in [SECURITY.md](SECURITY.md) gets closed
by doing it.

The goal is not to port the demo. It is to move the three things the browser
should never have owned — **the data, the permission rules, and the identity
check** — to the other side of a network boundary, and leave the browser holding
nothing but a token and some HTML.

Until then the app keeps running on its built-in demo data. Nothing below needs
to happen before the backend does; section 12 says what is worth doing first.

## Status: the database exists (2 December 2026)

The schema is live in the Supabase project **Workshop** (ref `husxhiselngcqjyaxdzm`,
Sydney region, Postgres 17): 25 tables, row level security on every one, 53
policies, 36 references bound to one company, the platform defaults, and a
private photo bucket with 4 policies. **It holds no company data**: the demo
keeps its own data in the browser, and the database only ever stores real
workshops, each created when its owner confirms their email.

Everything is in `supabase/` in the repository:

| File | What it is |
|---|---|
| `migrations/20261202000001_schema.sql` | Tables, indexes, company-bound references, helper functions, guards, policies, hidden columns, `create_shop` |
| `migrations/20261202000002_platform_defaults.sql` | The starting values for a new company, **generated** from the `DEFAULT_*` constants in `index.html` by `extract_defaults.js`, so the app and the database never drift |
| `migrations/20261202000003_storage.sql` | The `shop-files` bucket, one folder per company |
| `tests/isolation.sql` | 107 checks: two companies and a technician, every table, every way of seeing, changing or mixing another company's data |
| `run.js` | Runs each step through the Management API: `info`, `inventory`, `dryrun`, `apply`, `verify`, `isolation` |
| `setup_all.sql`, `tests/trial_run.sql`, `tests/check_live.sql` | The same, ready to paste into the SQL Editor |

The isolation suite passed 107 of 107 in a trial that was rolled back, and again
against the live schema; both times it left nothing behind.

### Where the real database differs from the sketches below

Running the plan against Postgres changed five things. The sections below keep
their reasoning; these are the corrections.

1. **Helpers live in a `private` schema, not `auth`.** Supabase no longer lets a
   project create objects in `auth`. `auth.shop_id()`, `auth.app_role()` and
   `auth.can()` are `private.shop_id()`, `private.app_role()` and
   `private.can()`. They read the caller's **profile** on every statement rather
   than token claims, so a deactivated user or a changed role takes effect at
   once and no access-token hook has to be set up. Policies call them as
   `(select private.shop_id())`, worked out once per query.
2. **Cost and price are hidden with column grants, not views.** A
   `security_invoker` view cannot read a table the caller has no select on, so
   §7's views would have broken. Instead the cost and price columns of `parts`,
   `services`, `order_items` and `po_items` are withheld from every signed-in
   user, and `part_prices()`, `service_prices()`, `order_item_prices(order)` and
   `po_item_costs(po)` hand them back only when the company's matrix allows.
3. **Nothing can point across companies.** Row rules only check a row's own
   company. Every reference is now a `(shop_id, id)` pair, so a job can never
   name another company's customer, car, part or staff member, even from a
   server-side mistake; and a job's car must belong to the job's own customer.
   The two schedule link tables gained `shop_id` for this.
4. **Jobs and purchase orders keep the code they were issued with** (`code`, e.g.
   `WO-1048`) beside `number`, so changing the prefix later never renames an old
   job. `private.next_code()` skips a code already used, as the app does.
5. **A company is created only after its owner confirms their email.**
   `create_shop` refuses an unconfirmed address, and an account that already
   belongs to a company.

Still to build, in the order of §13: the write functions of §9 (`check_in`,
`approve_quote`, `take_payment` and the rest), sign-in and sign-up in the app,
and the app's data layer of §12. Until they exist, jobs, quote lines, payments
and stock movements can only be written by those functions, so the app cannot
yet write to the database, and nothing can reach it that bypasses the rules.

---

## 0. Decisions this plan is built on

| Question | Decision |
|---|---|
| Who uses it | Many workshops. **Each company is separate**: its own staff, customers, cars, jobs, parts, prices, schedule and settings. No company can see another's data |
| Staff | A staff member belongs to one company, so one login is one company. Someone who works for two has two logins. If that changes, add a `memberships` table (person, company, role) and a company switcher; nothing else in this plan moves |
| Branches | Not modelled. Each branch is its own company. Shared customers or stock across branches would need a company-above-branches level, decided before Phase 1, not after |
| Default data | A new company starts from the platform's defaults — checklist, lists, labour prices, service schedule, car-area words, timings, permission matrix — copied into its own settings at sign-up. From then on they are the company's own. The demo's sample jobs and customers belong to the demo company only |
| Payments | Two separate things, both later: customers paying a workshop, and workshops paying for NEXAUTO. Kept in separate tables with separate rules (section 11) |
| Money | Integer cents, in each company's own currency |
| Files | Part and car photos in Supabase Storage, in a folder per company |

---

## 1. Why Supabase fits this app

| Need | What Supabase gives |
|---|---|
| Companies kept apart | Row Level Security runs inside Postgres — every query is filtered to the caller's company whether it comes from the app, curl, or a stolen token |
| Real auth | bcrypt passwords, signed JWTs, refresh rotation, invites and password reset by email |
| Multi-device | Realtime subscriptions replace "data lives in one browser" |
| Money-safe writes | Postgres transactions and functions for stock and payment |
| Payment providers | Edge Functions receive webhooks and hold provider keys server-side |
| Small team | Managed; no server to run |

The alternative — a hand-written API — is more flexible and much more work. The
deciding factor is RLS: it puts the rule next to the data, so a forgotten check
in one endpoint cannot leak another company's table.

---

## 2. Companies and how they are kept apart

Every table carries `shop_id`. A signed-in user's token carries their
`shop_id` (section 5), and every policy starts with `shop_id = auth.shop_id()`.
That one clause is what keeps companies apart, so it is tested on its own: the
**isolation suite** signs in as a user of company A and asserts that every table,
view and RPC returns nothing of company B's and refuses to write to it.

**Signing a company up** is the one write that happens before anyone belongs to
a company. The demo's "Create your workshop" becomes a `create_shop` RPC that, in
one transaction:

1. creates the `shops` row and its `shop_settings`,
2. copies the platform defaults (section 4) into that company's settings,
   services and schedule — with or without the sample parts catalogue, as the
   demo's setup already offers,
3. creates the owner's `profiles` row against the `auth.users` entry made by
   sign-up,
4. starts the company's job, PO and invoice numbers at their first value.

It needs rate limiting and, while sign-up is not public, an invite token.

**Numbers are per company.** WO-1001 exists once in each company. Numbers come
from a `counters` row per company and kind, taken inside the RPC that creates
the record, so two tablets never hand out the same number. The prefix is the
company's own (Settings → General → Numbering), and the owner can move the next
number on; a number already used is skipped, as the demo's `nextNumber()` does:

```sql
create table counters (
  shop_id uuid not null references shops(id) on delete cascade,
  kind    text not null check (kind in ('order','po','invoice')),
  prefix  text not null default '' check (prefix ~ '^[A-Za-z0-9/-]{0,8}$'),
  next    integer not null check (next >= 1),
  primary key (shop_id, kind)
);

create or replace function next_number(p_kind text) returns integer
language sql volatile as $$
  update counters set next = next + 1
   where shop_id = auth.shop_id() and kind = p_kind
  returning next - 1
$$;
```

---

## 3. Data model

Twenty-five tables. Everything the demo keeps in its one `DB` object has a home
here; the right-hand column of the mapping below says where. They are grouped by
subject for reading; a migration creates them in dependency order (suppliers
and parts before the schedule's link tables, for instance).

```sql
-- the company, and everything it configures
create table shops (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  status      text not null default 'active' check (status in ('active','read_only','closed')),
  created_at  timestamptz not null default now()
);

create table shop_settings (
  shop_id     uuid primary key references shops(id) on delete cascade,
  app_name    text not null,
  color       text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  address     text not null default '',
  phone       text not null default '',
  reg_no      text not null default '',
  quote_terms text,             -- null: the platform default; '' leaves it off the quotation
  report_note text,             -- likewise for the health report
  currency    text not null,
  tax_label   text not null,
  tax_rate    numeric(5,2) not null default 0 check (tax_rate >= 0),
  perms       jsonb not null,   -- the role matrix; policies read it (section 6)
  lists       jsonb not null,   -- checklist, payment methods, categories, adjust reasons, tiers, follow-up reasons
  timings     jsonb not null,   -- every number in Settings → Timing
  area_words  jsonb not null    -- [area, [word, …]] per area of the car, in the company's own language
);

-- one row per staff member; id matches auth.users.id
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  shop_id     uuid not null references shops(id),
  full_name   text not null,
  username    text,             -- shown in the app; sign-in is by email
  role        text not null check (role in ('owner','manager','advisor','technician')),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (shop_id, username)
);

create table services (           -- the labour price list
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id),
  name        text not null,
  price_cents integer not null check (price_cents >= 0),
  cost_cents  integer not null default 0 check (cost_cents >= 0),
  active      boolean not null default true,   -- removed, never deleted: past lines still point here
  unique (shop_id, lower(name))
);

create table service_schedule (   -- how often each wear part is due
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references shops(id),
  name         text not null,
  zone         text not null check (zone in ('engine','brakes','tyres','battery','lights',
                 'suspension','cooling','glass','cabin','underbody')),
  car_part     text,            -- a CAR_PARTS id the 3D car can light; '' somewhere in the zone; null: the default's
  every_km     integer not null default 0 check (every_km >= 0),
  every_months integer not null default 0 check (every_months >= 0),
  on_condition boolean not null default false,  -- replaced when worn; the interval is a usual life
  active       boolean not null default true,
  check (every_km > 0 or every_months > 0),
  unique (shop_id, lower(name))
);
create table service_schedule_parts (
  schedule_id uuid not null references service_schedule(id) on delete cascade,
  part_id     uuid not null references parts(id),
  primary key (schedule_id, part_id)
);
create table service_schedule_services (
  schedule_id uuid not null references service_schedule(id) on delete cascade,
  service_id  uuid not null references services(id),
  primary key (schedule_id, service_id)
);

create table counters ( … );      -- section 2

-- customers and their cars
create table customers (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id),
  name       text not null,
  phone      text not null,
  tier       text not null,       -- one of the company's tiers; no built-in default
  created_at timestamptz not null default now(),
  unique (shop_id, phone)
);

create table vehicles (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id),
  customer_id uuid not null references customers(id) on delete cascade,
  plate       text not null,
  model       text not null,
  color       text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  photo_path  text,               -- in Storage, section 10
  unique (shop_id, plate)
);

-- work done before the car came here, or a part this car does not have
create table vehicle_service_records (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references shops(id),
  vehicle_id   uuid not null references vehicles(id) on delete cascade,
  schedule_id  uuid not null references service_schedule(id),
  done_on      date,
  odometer_km  integer check (odometer_km >= 0),
  not_fitted   boolean not null default false,
  recorded_by  uuid not null references profiles(id),
  recorded_at  timestamptz not null default now(),
  check (not_fitted or done_on is not null),
  unique (vehicle_id, schedule_id)
);

-- stock
create table suppliers (
  id       uuid primary key default gen_random_uuid(),
  shop_id  uuid not null references shops(id),
  name     text not null,
  phone    text not null default '',
  unique (shop_id, lower(name))
);

create table parts (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id),
  sku         text not null,
  name        text not null,
  category    text not null,
  stock       integer not null default 0 check (stock >= 0),
  reserved    integer not null default 0 check (reserved >= 0 and reserved <= stock),
  reorder_at  integer not null default 0,
  cost_cents  integer not null,          -- restricted column, see section 7
  price_cents integer not null,
  supplier_id uuid references suppliers(id),   -- on delete: refused while referenced
  zone        text,                      -- null: worked out from name; 'none': not on the car
  image_path  text,
  unique (shop_id, sku)
);

create table purchase_orders (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references shops(id),
  number      integer not null,
  supplier_id uuid not null references suppliers(id),
  status      text not null default 'ordered' check (status in ('ordered','received')),
  created_by  uuid not null references profiles(id),
  created_at  timestamptz not null default now(),
  received_by uuid references profiles(id),
  received_at timestamptz,
  unique (shop_id, number)
);
create table po_items (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id),
  po_id      uuid not null references purchase_orders(id) on delete cascade,
  part_id    uuid not null references parts(id),
  qty        integer not null check (qty > 0),
  cost_cents integer not null,
  unique (po_id, part_id)                -- duplicate SKUs are merged, as in the demo
);

create table stock_movements (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references shops(id),
  part_id    uuid not null references parts(id),
  qty        integer not null,
  kind       text not null check (kind in ('receive','sale','adjust')),
  ref        text,
  reason     text,
  actor_id   uuid not null references profiles(id),
  at         timestamptz not null default now()
);

-- jobs
create table orders (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references shops(id),
  number         integer not null,      -- shown as WO-<number>
  customer_id    uuid not null references customers(id),
  vehicle_id     uuid not null references vehicles(id),
  stage          text not null check (stage in
                   ('reception','pre-inspection','quotation','in-service',
                    'awaiting-payment','completed','declined')),
  quote_status   text not null default 'draft' check (quote_status in ('draft','sent','approved','rejected')),
  advisor_id     uuid references profiles(id),
  technician_id  uuid references profiles(id),
  mileage        integer not null check (mileage >= 0),
  complaint      text not null default '',
  discount_cents integer not null default 0 check (discount_cents >= 0),
  work_done      boolean not null default false,
  stage_since    timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  unique (shop_id, number)
);
-- one open job per car, enforced by the database rather than the form
create unique index one_open_job_per_vehicle on orders (vehicle_id)
  where stage not in ('completed','declined');

create table inspection_items (       -- a copy of the checklist taken at check-in
  id        uuid primary key default gen_random_uuid(),
  shop_id   uuid not null references shops(id),
  order_id  uuid not null references orders(id) on delete cascade,
  position  integer not null,
  name      text not null,
  status    text not null default 'unchecked' check (status in ('unchecked','good','attention','problem')),
  note      text not null default '',
  unique (order_id, position)
);

create table order_items (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references shops(id),
  order_id        uuid not null references orders(id) on delete cascade,
  kind            text not null check (kind in ('part','labor')),
  part_id         uuid references parts(id),
  service_id      uuid references services(id),
  name            text not null,
  qty             integer not null check (qty > 0),
  price_cents     integer not null,     -- copied when added, never joined
  cost_cents      integer not null,     -- restricted column
  approved        boolean not null default false,
  needs_price     boolean not null default false,
  answers_finding integer,              -- inspection_items.position this line answers
  added_by        uuid references profiles(id),
  check ((kind = 'part') = (part_id is not null))
);

create table job_notes (
  id        uuid primary key default gen_random_uuid(),
  shop_id   uuid not null references shops(id),
  order_id  uuid not null references orders(id) on delete cascade,
  author_id uuid not null references profiles(id),
  body      text not null check (char_length(body) between 1 and 500),
  at        timestamptz not null default now()
);

create table order_events (           -- the job's Activity list; written inside each RPC
  id       bigserial primary key,
  shop_id  uuid not null references shops(id),
  order_id uuid not null references orders(id) on delete cascade,
  actor_id uuid references profiles(id),
  text     text not null,
  at       timestamptz not null default now()
);

-- money in; see section 11 for what this grows into
create table payments (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references shops(id),
  order_id     uuid not null references orders(id),
  method       text not null,           -- one of the company's payment methods
  amount_cents integer not null check (amount_cents > 0),
  paid_at      timestamptz not null default now(),
  settled      boolean not null,        -- has the money actually arrived
  settled_at   timestamptz,
  settled_by   uuid references profiles(id),
  check (settled = (settled_at is not null))
);

create table follow_ups (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references shops(id),
  customer_id     uuid not null references customers(id) on delete cascade,
  kind            text not null check (kind in ('service-due','inspection-finding','declined-quote','custom','insurance','road-tax')),
  created_by      uuid references profiles(id),   -- who added a custom one
  text            text not null,
  due_at          timestamptz not null,
  source_order_id uuid references orders(id),
  status          text not null default 'open' check (status in ('open','done')),
  created_at      timestamptz not null default now()
);

create table audit_log (               -- security record; owners read it, nobody edits it
  id        bigserial primary key,
  shop_id   uuid not null references shops(id),
  actor_id  uuid not null references profiles(id),
  action    text not null,
  entity    text not null,
  entity_id uuid,
  detail    jsonb,
  at        timestamptz not null default now()
);

-- the platform's starting values for a new company (section 4)
create table platform_defaults (
  key   text primary key,   -- 'lists', 'timings', 'perms', 'services', 'schedule', 'area_match', 'body_match', 'catalogue'
  value jsonb not null
);
```

### Where each part of the demo's `DB` goes

| Demo | Supabase |
|---|---|
| `DB.staff` | `auth.users` + `profiles` |
| `DB.customers[].vehicles[]` | `customers`, `vehicles` — vehicles stop being nested |
| `vehicle.body`, `.color`, `.photo`, `.service` | `vehicles` columns, Storage, `vehicle_service_records` |
| `DB.orders[]` | `orders` |
| `order.inspection[]` | `inspection_items` |
| `order.items[]` | `order_items` |
| `order.payment` | `payments` |
| `order.remarks[]` | `job_notes` |
| `order.log[]` | `order_events` |
| `DB.inventory[]` | `parts` |
| `DB.suppliers[]` | `suppliers` |
| `DB.purchaseOrders[]` | `purchase_orders`, `po_items` |
| `DB.movements[]` | `stock_movements` |
| `DB.opportunities[]` | `follow_ups` |
| `DB.settings` | `shop_settings`, plus `services`, `service_schedule` and its two link tables |
| `DB.nextWO`, `DB.nextPO` | `counters` |
| ids from `uid()`, times from the browser clock | `gen_random_uuid()` and `now()` on the server |

Constraints the demo checks in JavaScript become database rules: one open job
per car (the unique index above), reserved never above stock, a quote cannot be
sent while a line `needs_price`, a supplier cannot be removed while parts or
orders point at it, and the inspection is a copy of the checklist, so editing
the checklist never rewrites a job.

---

## 4. Where every value comes from

Nothing about a workshop is fixed in code. The table is the contract: if a value
is not on it, it is not meant to vary between companies.

| Value | In the demo | In Supabase | Changed by |
|---|---|---|---|
| Name, address, phone, registration number, brand colour | `settings.appName`, `.shop`, `.color` | `shop_settings` | Owner (colour: owner or manager) |
| Quotation terms and the health report's note | `settings.shop.quoteTerms`, `.reportNote` over `DEFAULT_PAPERWORK` | `shop_settings.quote_terms`, `.report_note` | Owner |
| Currency, tax label and rate | `settings.money` | `shop_settings` | Owner, manager |
| What each role may do | `settings.perms` over `BASE_PERMS` | `shop_settings.perms` — and policies read it | Owner |
| Checklist, payment methods, part categories, adjust reasons, customer tiers, follow-up reasons | `settings.lists` | `shop_settings.lists` | Owner, manager |
| Labour prices | `settings.services` | `services` | Owner, manager |
| Service schedule | `settings.schedule` | `service_schedule` + links | Owner, manager |
| Every number in Settings → Timing (19 of them: follow-ups, stalled jobs, stock planning, sign-in policy, discount cap, quote validity, service-life warning, old mileage, lapsed regulars, stock cover) | `settings.timings` over `DEFAULT_TIMINGS` | `shop_settings.timings` | Owner, manager; sign-in policy owner |
| Words that put a line in an area of the car | `settings.areaWords` over `DEFAULT_AREA_WORDS` | `shop_settings.area_words` | Owner, manager (Settings → Lists → Areas of the car) |
| Which part of the car a schedule item is | `schedule[].part` | `service_schedule.car_part` | Owner, manager |
| Staff | `DB.staff` | `profiles` | Owner |
| Job and PO number prefixes, and the next number | `settings.numbering` over `DEFAULT_NUMBERING`; `DB.nextWO`, `DB.nextPO` | `counters.prefix`, `.next` | Owner (the RPCs take each number) |
| The starting values for all of the above | the `DEFAULT_*` constants in `index.html` | `platform_defaults`, copied by `create_shop` | The platform |

**What stays in code, on purpose:**

- the job stages and their gates — they are the process, and the database
  enforces the same machine;
- the four role names — the matrix of what each may do is data; the roles are
  the schema;
- the ten areas of the car and the parts the 3D car draws (`CAR_PARTS`), with
  where each sits — each is a piece of the one model that has to be drawn.
  Which part a schedule item is, and which words land in which area, are the
  company's;
- the arithmetic of money and stock;
- library versions and integrity hashes;
- the AI model name, which moves into the Edge Function's configuration.

---

## 5. Authentication — closes C3, H1, H2

Supabase Auth, email + password. Passwords are bcrypt'd server-side and never
reach the browser; `digest()` in `index.html` is deleted, not ported.

**Usernames.** Staff sign in with their email. Keeping the demo's bare-username
field is possible via a `username → email` lookup RPC, but it adds an
unauthenticated endpoint that confirms which usernames exist, and with many
companies a username is only unique within one. Use real email addresses: they
also give password reset and invites for free. The owner adds staff by inviting
an email; the invite carries the company and role.

**Role and company claims.** Put `app_role` and `shop_id` into the JWT with a
custom access token hook, so policies read them from the token instead of
re-querying `profiles` on every row:

```sql
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb language plpgsql stable as $$
declare claims jsonb; p record;
begin
  select role, shop_id, active into p from public.profiles where id = (event->>'user_id')::uuid;
  if p is null or not p.active then
    return jsonb_set(event, '{claims,app_role}', '"none"');
  end if;
  claims := event->'claims';
  claims := jsonb_set(claims, '{app_role}', to_jsonb(p.role));
  claims := jsonb_set(claims, '{shop_id}', to_jsonb(p.shop_id));
  return jsonb_set(event, '{claims}', claims);
end $$;

create or replace function auth.app_role() returns text
language sql stable as $$ select coalesce(auth.jwt()->>'app_role','none') $$;

create or replace function auth.shop_id() returns uuid
language sql stable as $$ select nullif(auth.jwt()->>'shop_id','')::uuid $$;
```

> **The footgun to avoid:** a policy on `profiles` that does
> `select role from profiles where id = auth.uid()` recurses infinitely. Claims
> from the token avoid it. The trade-off is that a role change only takes effect
> on the next token refresh — set the refresh interval to 5 minutes and force a
> sign-out on deactivation.

**Step-up for privilege operations (H2).** Changing a role, resetting a
password, or deactivating a user requires a fresh re-authentication; check
`auth.jwt()->>'aal'` or a recent `auth_time` claim in the RPC.

**Lockout.** The demo's lockout counters go; Supabase Auth rate-limits sign-in
attempts per address and per IP.

---

## 6. Permissions come from the company's own matrix

An owner who ticks a box in Settings → Roles must change what the **database**
allows, not just what the screen shows. So no policy names a role. Every policy
asks the company's matrix:

```sql
create or replace function auth.can(p_perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.app_role() = 'owner'          -- the owner always can, as in the demo
      or coalesce((s.perms -> auth.app_role() ->> p_perm)::boolean, false)
    from shop_settings s
   where s.shop_id = auth.shop_id()
$$;
```

The permission keys are the demo's own fourteen — `all`, `checkin`, `additems`,
`edit`, `discount`, `approve`, `price`, `cost`, `revenue`, `pay`, `purchase`,
`suppliers`, `config`, `staff` — so the matrix moves across unchanged.

---

## 7. Hiding cost and profit properly — closes C1

This is the finding CSS cannot fix: **RLS filters rows, not columns.** A
technician denied `cost_cents` still needs `parts` rows to do their job.

**A. Views per audience (recommended).** Revoke direct access to the base table;
expose views that physically lack the restricted columns, gated by the matrix:

```sql
revoke all on parts from authenticated;

create view parts_basic  with (security_invoker = on) as
  select id, shop_id, sku, name, category, stock, reserved, reorder_at, supplier_id, zone, image_path
  from parts;                                          -- no cost, no price
create view parts_priced with (security_invoker = on) as
  select id, shop_id, sku, name, category, stock, reserved, reorder_at, supplier_id, zone, image_path, price_cents
  from parts where auth.can('price');                 -- price, still no cost
create view parts_full   with (security_invoker = on) as
  select * from parts where auth.can('cost');

create policy parts_read on parts for select to authenticated
  using (shop_id = auth.shop_id());
```

With `security_invoker` the base-table policy still applies, so a view cannot
be used to escape RLS or cross into another company. The same pattern covers
`order_items` and `services`.

**B. Column privileges** cannot vary by app role in Supabase, because every
signed-in user is the same database role. **C. Security-definer RPCs** returning
role-shaped JSON are for the aggregates — dashboard revenue, margin, reports —
where the answer itself is the secret. Use A for tables and C for those figures.

The dashboard's analysis is one such RPC, `dashboard_stats(p_from, p_to)`,
returning the figures `analysisHTML()` works out in the demo for the period and
the one before: paid jobs, check-ins, quote approval, check-in to paid, new
customers, the job flow, check-ins by weekday, and — only when `auth.can('revenue')`
— revenue, profit, the parts and labour split and the top earners. Without
`all` it counts only the caller's own jobs, exactly as the demo does. Customer
cars due for service is the service-life calculation run over every vehicle,
so it belongs in a nightly materialised view rather than on each page load.

---

## 8. Row Level Security — closes C2, H3

Enable on every table. Each policy is "this company" plus "the matrix allows it":

```sql
alter table orders enable row level security;

-- Your company's jobs; without "all", only the ones you are on.
create policy orders_read on orders for select to authenticated using (
  shop_id = auth.shop_id()
  and (auth.can('all') or technician_id = auth.uid() or advisor_id = auth.uid())
);

-- Jobs are created by check_in(), never by a bare insert.
-- (Technicians can check cars in by default, so this must not be role-based.)
create policy orders_no_insert on orders for insert to authenticated with check (false);

create policy orders_update on orders for update to authenticated
  using (shop_id = auth.shop_id()
         and (auth.can('all') or technician_id = auth.uid() or advisor_id = auth.uid()))
  with check (shop_id = auth.shop_id());
```

What someone without `edit` may change on a job — inspection, work done,
mileage, complaint, technician — is enforced by a trigger, because `with check`
cannot express "only these columns changed":

```sql
create or replace function enforce_job_scope() returns trigger
language plpgsql as $$
begin
  if not auth.can('edit') and
     (new.discount_cents, new.quote_status) is distinct from (old.discount_cents, old.quote_status) then
    raise exception 'pricing, discount and sending need the edit permission';
  end if;
  return new;
end $$;
create trigger orders_scope before update on orders
  for each row execute function enforce_job_scope();
```

**The discount cap** moves into `set_discount()`, computed against the server's
own subtotal and the company's `timings.discountCap`, and lifted only by
`auth.can('discount')`.

**Audit log (H3):** insert-only for everyone, readable by owners, updatable and
deletable by nobody.

```sql
alter table audit_log enable row level security;
create policy audit_insert on audit_log for insert to authenticated
  with check (shop_id = auth.shop_id() and actor_id = auth.uid());
create policy audit_read on audit_log for select to authenticated
  using (shop_id = auth.shop_id() and auth.app_role() = 'owner');
-- no update, no delete policy: therefore no update, no delete.
```

---

## 9. Every write, and where it goes

Every place the app changes data today, and what replaces it. "One step" means
the work must happen in a single transaction — with two advisors on two tablets,
a sequence of separate writes is a race. Each of those is a `security definer`
RPC that checks `auth.can(...)`, writes its `order_events` line and its
`audit_log` row in the same transaction.

| What the user does | In the app today | In Supabase | One step |
|---|---|---|---|
| Sets up a company | `modalSetupShop`, `blankShop` | `create_shop` | Yes |
| Adds, edits or deactivates staff | `modalNewStaff`, `modalEditStaff`, `removeStaff` | Auth invite + `profiles`; role and deactivation need step-up | Yes |
| Changes name, details, colour, money rules, timings | `modalAppName`, `modalShopDetails`, `modalMoneyRules`, `modalTimings`, colour swatch | update `shop_settings` | — |
| Changes the role matrix | `setPerm`, roles reset | update `shop_settings.perms`, owner only | — |
| Edits a list | `setList` | update `shop_settings.lists` | — |
| Edits labour prices | `setServices` and its buttons | `services` insert and update; removal sets `active = false` | — |
| Edits the service schedule | `setSchedule`, `modalScheduleItem` | `service_schedule` + link tables | Yes |
| Adds a customer | `modalNewCustomer` | `customers` + first `vehicles` row | Yes |
| Adds a car | `modalAddVehicle` | `vehicles` | — |
| Sets a car's shape, colour, photo | `modalVehicle` | `vehicles` update + Storage upload | — |
| Records service done elsewhere, or not fitted | `modalLifeRecord`, not-on-this-car | upsert `vehicle_service_records` | — |
| Checks a car in | `modalNewOrder` | `check_in`: customer and car if new, next number, checklist copy, closes the booked follow-up | Yes |
| Edits job details | `modalEditOrder` | `orders` update | — |
| Starts or finishes inspection | `doStartInsp`, `doFinishInsp` | `start_inspection`, `finish_inspection` (every point marked) | Yes |
| Marks a checklist point or note | `insp-set`, `insp-note` | `inspection_items` update | — |
| Adds a part or labour line | `modalAddPart`, `modalAddLabor` | `add_item`: price and cost copied on the server; quote back to draft | Yes |
| Prices a line | `modalPriceItem` | `price_item`, needs `edit` and `price` | — |
| Removes a line | remove-item | `remove_item`: un-reserves an approved part; quote back to draft | Yes |
| Sets a discount | discount box | `set_discount`, capped on the server | Yes |
| Sends the quote | `doSendQuote` | `send_quote`: refuses a line that needs a price | Yes |
| Records approve or decline | `doApprove`, `doDecline` | `approve_quote` (reserve every part or none), `decline_quote` (+ follow-up) | Yes |
| Approves extra work | `doApproveExtra` | `approve_extra`, needs `approve` | Yes |
| Marks work done | `doWorkDone` | `orders` update | — |
| Takes payment | `modalPayment` | `take_payment`: stock out, movements, payment row, job closed, follow-ups | Yes |
| Confirms money arrived | settle-payment | `settle_payment` | Yes |
| Adds a job note | add-note | `job_notes` insert | — |
| Closes a follow-up | done-opp | `follow_ups` update | — |
| Adds a part to stock | `modalNewPart` | `parts` insert + Storage upload | — |
| Adjusts stock, prices or photo | `modalAdjust` | `adjust_stock`: level and movement together | Yes |
| Raises a purchase order | `modalNewPO` | `create_po`: next number and lines | Yes |
| Receives a purchase order | receive-po | `receive_po`: stock up and status together | Yes |
| Adds, edits or removes a supplier | `modalNewSupplier`, `modalEditSupplier`, `removeSupplier` | `suppliers`; removal refused while referenced | — |
| Signs in or out | `attemptLogin`, `signOut` | Supabase Auth | — |
| Asks a question | `askClaude` | an Edge Function holding the key, re-applying the role filter | — |
| Resets the demo | reset | the demo company only: a reseed function | Yes |

Stock decrement is always conditional, never read-then-write:

```sql
update parts
   set stock = stock - v_qty, reserved = reserved - v_qty
 where id = v_part_id and shop_id = auth.shop_id() and stock >= v_qty
returning stock into v_left;
if not found then
  raise exception 'insufficient stock for %', v_part_id;
end if;
```

---

## 10. Files

Part and car photos move out of the data and into a Storage bucket, one folder
per company: `shop-files/<shop_id>/parts/<part_id>.jpg` and
`shop-files/<shop_id>/vehicles/<vehicle_id>.jpg`. The app keeps shrinking a photo
before it uploads it (200px for parts, 360px for cars), so storage stays small.

```sql
create policy files_own_company on storage.objects for all to authenticated
  using (bucket_id = 'shop-files' and (storage.foldername(name))[1] = auth.shop_id()::text)
  with check (bucket_id = 'shop-files' and (storage.foldername(name))[1] = auth.shop_id()::text);
```

---

## 11. Payments, later

Two kinds of payment, which must not share tables or rules.

**Customers paying a workshop.** Today a job has one payment with a "has the
money arrived" flag. That is the smallest thing that keeps revenue honest, and
the `payments` table above already allows more than one row per job. When real
billing arrives:

- add `invoices` — a number from `counters`, and `net_cents`, `tax_cents`,
  `total_cents` **as calculated at the time**, so a later tax change never
  alters an issued invoice;
- let `payments` point at an invoice and add `kind` (`deposit`, `payment`,
  `refund`), `provider` and `provider_ref`, so deposits, part payments and
  refunds are rows, and "paid" means the rows add up to the total;
- card and online payments go through a provider's hosted checkout or payment
  link. NEXAUTO never sees a card number. An Edge Function receives the
  provider's webhook, checks its signature, and marks the payment settled — so
  "money arrived" becomes a fact from the provider, not a staff member's answer;
- the provider's secret key lives in the Edge Function's environment, per
  company if each workshop has its own merchant account.

**Workshops paying for NEXAUTO.** A platform concern, invisible to the companies'
staff: `plans` and `shop_subscriptions` (company, plan, status, provider customer
and subscription ids, current period end), written only by the billing
webhook. An unpaid company's `shops.status` becomes `read_only`: policies still
let it read and export its data, and refuse writes.

---

## 12. The app's side: one data layer

The pages need not change. Every `render*` function reads the in-memory `DB`
object, and that is a good shape to keep: after sign-in, a `loadShop()` fills
the same shape the demo keeps in browser storage, and realtime subscriptions
keep it fresh.

It must not load the whole company. A large company has hundreds of thousands
of jobs a year, so `loadShop()` takes the settings, staff, open jobs, today's
work and the parts list; history arrives a page at a time when someone scrolls
or searches; and the dashboard's and reports' figures come from RPCs
(`dashboard_stats` in §7) on a read replica rather than from adding up every job
in the browser. [SCALE.md](SCALE.md) has the measurements behind this, the
indexes, and what happens when the database or the network fails.

What must change is how data is written. Today about fifty places change `DB`
directly and then call `save()`. Each becomes one named command — the left-hand
column of section 9 — that sends its RPC or insert, then updates `DB` from what
the server returns. Two rules make this easy to switch:

1. **Commands first, backend second.** Route every write through a command while
   the app still saves to browser storage. Nothing visible changes and the 800
   browser tests prove it. Then each command's body is swapped for its RPC, one
   at a time, behind a flag.
2. **The server decides, the client hints.** The `can()` checks in the app stay
   as the way to decide what to grey out; the database is the authority.

---

## 13. Migration phases

**Phase 0 — now, no backend needed.**
- Done: Chart.js and three.js pinned with integrity hashes (M3). Every value a
  company might want different is in its settings with the old value as the
  default (section 4).
- Still to do: a CSP meta tag and self-hosted fonts (M4); show the demo-accounts
  card only for the demo company (M2); route every write through commands
  (section 12).

**Phase 1 — schema and policies.** Create the project, run the migrations, load
`platform_defaults` from the app's `DEFAULT_*` constants, and create two test
companies. Write the policy and isolation suites *first*: for each of the four
roles, what they can read and write on every table, and that nothing crosses
between the two companies. These suites are the deliverable — the SQL is what
makes them pass.

**Phase 2 — read path.** `loadShop()` fills `DB` from the company's tables and
views. The UI barely changes.

**Phase 3 — write path.** Swap each command's body for its RPC.

**Phase 4 — auth and companies.** `create_shop`, invites, and
`supabase.auth.signInWithPassword`. Delete `digest()`, the session helpers and
the lockout code. The login screen's markup survives; only its submit handler
changes.

**Phase 5 — realtime, files and cleanup.** Subscribe to `orders`, `parts` and
`follow_ups`; move photos to Storage; remove `localStorage` from everything but
per-device conveniences.

**Phase 6 — payments**, when wanted: invoices, provider checkout and webhooks.
**Phase 7 — subscriptions**, when NEXAUTO charges companies.

Phases 2–4 can ship behind a flag, with the browser-storage path as fallback, so
the demo keeps working on GitHub Pages throughout.

---

## 14. What to carry over unchanged

- the permission matrix — it is the correct specification, it just gets a new
  enforcement point in `auth.can()`;
- the validation rules (duplicate plate, mileage regression, one open job per
  car, empty or unpriced quote), which become constraints and RPC checks;
- the stage machine and its gates;
- the service-life rules in [PROCESS.md](PROCESS.md) §3c, which read the same
  records from tables instead of the blob;
- the test suite's *intent*. The 800 browser tests become the UI contract; add a
  parallel SQL-level suite that asserts the same rules against the database with
  each role's token, and an isolation suite across companies. **A rule tested
  only in the browser is not tested.**

---

## 15. Cost and effort, honestly

Supabase's free tier covers trying this with a handful of companies. The Pro
tier (~$25/month) is the realistic starting point once it holds real customer
data, mainly for backups, log retention and Storage. Many companies share one
project; there is no cost per company until storage or traffic grows.

A company with many branches needs more than the entry tier: a standby
database, point-in-time recovery and a read replica — see [SCALE.md](SCALE.md).

Effort is dominated by Phase 3 and the policy and isolation suites, not by
writing SQL. The schema above is a day or two. Getting every policy right, and
proving with tests that no company can see another's data, is the actual
project.
