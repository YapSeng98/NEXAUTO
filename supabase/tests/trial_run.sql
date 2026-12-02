-- NEXAUTO trial run: builds the whole database, runs the separation checks, then throws everything away.
-- It always ends in an error on purpose: the error message carries the results (NEXAUTO_RESULTS [...]) and guarantees nothing is kept.
begin;
-- NEXAUTO: the database for many workshops, each kept apart from the others.
-- Built from docs/SUPABASE_PLAN.md. Every table carries shop_id and has Row Level
-- Security on, so a signed-in user only ever sees their own company's rows, and
-- what they may do inside it comes from that company's own permission matrix.
-- Money is integer cents. Runs as one transaction: all of it or none of it.


create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;   -- helpers for policies; not exposed by the API

-- ============================================================ the company
create table public.shops (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  status      text not null default 'active' check (status in ('active','read_only','closed')),
  created_at  timestamptz not null default now()
);

create table public.shop_settings (
  shop_id     uuid primary key references public.shops(id) on delete cascade,
  app_name    text not null,
  color       text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  address     text not null default '',
  phone       text not null default '',
  reg_no      text not null default '',
  quote_terms text,             -- null: the platform default; '' leaves it off the quotation
  report_note text,             -- likewise for the health report
  currency    text not null,
  tax_label   text not null,
  tax_rate    numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 100),
  perms       jsonb not null,   -- the role matrix; policies read it
  lists       jsonb not null,   -- checklist, payment methods, categories, adjust reasons, tiers, follow-up reasons
  timings     jsonb not null,   -- every number in Settings → Timing
  area_words  jsonb not null    -- [area, [word, …]] per area of the car
);

-- one row per staff member; id is the Supabase Auth user
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  shop_id     uuid not null references public.shops(id),
  full_name   text not null,
  username    text,
  role        text not null check (role in ('owner','manager','advisor','technician')),
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (shop_id, username),
  unique (shop_id, id)
);
create index profiles_shop on public.profiles (shop_id);

create table public.counters (    -- job, PO and invoice numbers, per company
  shop_id uuid not null references public.shops(id) on delete cascade,
  kind    text not null check (kind in ('order','po','invoice')),
  prefix  text not null default '' check (prefix ~ '^[A-Za-z0-9/-]{0,8}$'),
  next    integer not null check (next >= 1),
  primary key (shop_id, kind)
);

create table public.services (    -- the labour price list
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id),
  name        text not null,
  price_cents integer not null check (price_cents >= 0),
  cost_cents  integer not null default 0 check (cost_cents >= 0),
  active      boolean not null default true,  -- removed, never deleted: past lines still point here
  unique (shop_id, id)
);
create unique index services_name on public.services (shop_id, lower(name));

-- ============================================================ stock
create table public.suppliers (
  id       uuid primary key default gen_random_uuid(),
  shop_id  uuid not null references public.shops(id),
  name     text not null,
  phone    text not null default '',
  unique (shop_id, id)
);
create unique index suppliers_name on public.suppliers (shop_id, lower(name));

create table public.parts (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id),
  sku         text not null,
  name        text not null,
  category    text not null,
  stock       integer not null default 0 check (stock >= 0),
  reserved    integer not null default 0 check (reserved >= 0 and reserved <= stock),
  reorder_at  integer not null default 0 check (reorder_at >= 0),
  cost_cents  integer not null default 0 check (cost_cents >= 0),   -- hidden column, see the grants below
  price_cents integer not null default 0 check (price_cents >= 0),  -- hidden from roles without "price"
  supplier_id uuid references public.suppliers(id),   -- a supplier cannot be removed while a part points at it
  zone        text,                                   -- null: worked out from the name; 'none': not on the car
  image_path  text,
  unique (shop_id, sku),
  unique (shop_id, id)
);
create index parts_supplier on public.parts (supplier_id);

-- ============================================================ the service schedule
create table public.service_schedule (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops(id),
  name         text not null,
  zone         text not null check (zone in ('engine','brakes','tyres','battery','lights',
                 'suspension','cooling','glass','cabin','underbody')),
  car_part     text,            -- a part the 3D car can light; '' somewhere in the zone
  every_km     integer not null default 0 check (every_km >= 0),
  every_months integer not null default 0 check (every_months >= 0),
  on_condition boolean not null default false,
  position     integer not null default 0,
  active       boolean not null default true,
  check (every_km > 0 or every_months > 0),
  unique (shop_id, id)
);
create unique index service_schedule_name on public.service_schedule (shop_id, lower(name));
create table public.service_schedule_parts (
  shop_id     uuid not null references public.shops(id),
  schedule_id uuid not null references public.service_schedule(id) on delete cascade,
  part_id     uuid not null references public.parts(id),
  primary key (schedule_id, part_id)
);
create index ssp_part on public.service_schedule_parts (part_id);
create table public.service_schedule_services (
  shop_id     uuid not null references public.shops(id),
  schedule_id uuid not null references public.service_schedule(id) on delete cascade,
  service_id  uuid not null references public.services(id),
  primary key (schedule_id, service_id)
);
create index sss_service on public.service_schedule_services (service_id);

-- ============================================================ customers and their cars
create table public.customers (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops(id),
  name       text not null,
  phone      text not null,
  tier       text not null,
  created_at timestamptz not null default now(),
  unique (shop_id, phone),
  unique (shop_id, id)
);
create index customers_name_trgm on public.customers using gin (name extensions.gin_trgm_ops);

create table public.vehicles (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id),
  customer_id uuid not null references public.customers(id) on delete cascade,
  plate       text not null,
  model       text not null,
  color       text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  photo_path  text,
  unique (shop_id, plate),
  unique (shop_id, id),
  unique (id, customer_id)       -- so a job's car must belong to the job's customer
);
create index vehicles_customer on public.vehicles (customer_id);
create index vehicles_plate_trgm on public.vehicles using gin (plate extensions.gin_trgm_ops);

-- work done before the car came here, or a part this car does not have
create table public.vehicle_service_records (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops(id),
  vehicle_id   uuid not null references public.vehicles(id) on delete cascade,
  schedule_id  uuid not null references public.service_schedule(id),
  done_on      date,
  odometer_km  integer check (odometer_km >= 0),
  not_fitted   boolean not null default false,
  recorded_by  uuid not null references public.profiles(id),
  recorded_at  timestamptz not null default now(),
  check (not_fitted or done_on is not null),
  unique (vehicle_id, schedule_id)
);
create index vsr_schedule on public.vehicle_service_records (schedule_id);

-- ============================================================ purchasing
create table public.purchase_orders (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops(id),
  number      integer not null,
  code        text not null,             -- as issued, e.g. PO-101; a later prefix change leaves it alone
  supplier_id uuid not null references public.suppliers(id),
  status      text not null default 'ordered' check (status in ('ordered','received')),
  created_by  uuid not null references public.profiles(id),
  created_at  timestamptz not null default now(),
  received_by uuid references public.profiles(id),
  received_at timestamptz,
  unique (shop_id, code),
  unique (shop_id, id)
);
create index po_supplier on public.purchase_orders (supplier_id);
create table public.po_items (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops(id),
  po_id      uuid not null references public.purchase_orders(id) on delete cascade,
  part_id    uuid not null references public.parts(id),
  qty        integer not null check (qty > 0),
  cost_cents integer not null default 0 check (cost_cents >= 0),   -- hidden column
  unique (po_id, part_id)
);
create index po_items_part on public.po_items (part_id);

create table public.stock_movements (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null references public.shops(id),
  part_id    uuid not null references public.parts(id),
  qty        integer not null,
  kind       text not null check (kind in ('receive','sale','adjust')),
  ref        text,
  reason     text,
  actor_id   uuid not null references public.profiles(id),
  at         timestamptz not null default now()
);
create index movements_part_at on public.stock_movements (shop_id, part_id, at desc);

-- ============================================================ jobs
create table public.orders (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references public.shops(id),
  number         integer not null,
  code           text not null,         -- as issued, e.g. WO-1048
  customer_id    uuid not null references public.customers(id),
  vehicle_id     uuid not null references public.vehicles(id),
  stage          text not null default 'reception' check (stage in
                   ('reception','pre-inspection','quotation','in-service',
                    'awaiting-payment','completed','declined')),
  quote_status   text not null default 'draft' check (quote_status in ('draft','sent','approved','rejected')),
  advisor_id     uuid references public.profiles(id),
  technician_id  uuid references public.profiles(id),
  mileage        integer not null check (mileage >= 0),
  complaint      text not null default '',
  discount_cents integer not null default 0 check (discount_cents >= 0),
  work_done      boolean not null default false,
  stage_since    timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  unique (shop_id, code),
  unique (shop_id, id)
);
-- one open job per car, enforced by the database rather than the form
create unique index one_open_job_per_vehicle on public.orders (vehicle_id) where stage not in ('completed','declined');
create index orders_open on public.orders (shop_id, stage) where stage not in ('completed','declined');
create index orders_created on public.orders (shop_id, created_at desc);
create index orders_customer on public.orders (customer_id);
create index orders_technician on public.orders (technician_id);
create index orders_advisor on public.orders (advisor_id);

create table public.inspection_items (     -- a copy of the checklist taken at check-in
  id        uuid primary key default gen_random_uuid(),
  shop_id   uuid not null references public.shops(id),
  order_id  uuid not null references public.orders(id) on delete cascade,
  position  integer not null,
  name      text not null,
  status    text not null default 'unchecked' check (status in ('unchecked','good','attention','problem')),
  note      text not null default '',
  unique (order_id, position)
);

create table public.order_items (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references public.shops(id),
  order_id        uuid not null references public.orders(id) on delete cascade,
  kind            text not null check (kind in ('part','labor')),
  part_id         uuid references public.parts(id),
  service_id      uuid references public.services(id),
  name            text not null,
  qty             integer not null check (qty > 0),
  price_cents     integer not null default 0 check (price_cents >= 0),  -- copied when added; hidden column
  cost_cents      integer not null default 0 check (cost_cents >= 0),   -- hidden column
  approved        boolean not null default false,
  needs_price     boolean not null default false,
  answers_finding integer,              -- inspection_items.position this line answers
  added_by        uuid references public.profiles(id),
  check ((kind = 'part') = (part_id is not null))
);
create index order_items_order on public.order_items (order_id);
create index order_items_part on public.order_items (part_id);
create index order_items_service on public.order_items (service_id);

create table public.job_notes (
  id        uuid primary key default gen_random_uuid(),
  shop_id   uuid not null references public.shops(id),
  order_id  uuid not null references public.orders(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  body      text not null check (char_length(body) between 1 and 500),
  at        timestamptz not null default now()
);
create index job_notes_order on public.job_notes (order_id);

create table public.order_events (         -- the job's Activity list
  id       bigserial primary key,
  shop_id  uuid not null references public.shops(id),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  text     text not null,
  at       timestamptz not null default now()
);
create index order_events_order on public.order_events (order_id);

create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops(id),
  order_id     uuid not null references public.orders(id),
  method       text not null,
  amount_cents integer not null check (amount_cents > 0),
  paid_at      timestamptz not null default now(),
  settled      boolean not null,        -- has the money actually arrived
  settled_at   timestamptz,
  settled_by   uuid references public.profiles(id),
  check (settled = (settled_at is not null))
);
create index payments_paid on public.payments (shop_id, paid_at desc);
create index payments_order on public.payments (order_id);

create table public.follow_ups (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references public.shops(id),
  customer_id     uuid not null references public.customers(id) on delete cascade,
  kind            text not null check (kind in ('service-due','inspection-finding','declined-quote','custom','insurance','road-tax')),
  created_by      uuid references public.profiles(id),
  text            text not null,
  due_at          timestamptz not null,
  source_order_id uuid references public.orders(id),
  status          text not null default 'open' check (status in ('open','done')),
  created_at      timestamptz not null default now()
);
create index follow_ups_due on public.follow_ups (shop_id, status, due_at);
create index follow_ups_customer on public.follow_ups (customer_id);

create table public.audit_log (            -- who did what; owners read it, nobody edits it
  id        bigserial primary key,
  shop_id   uuid not null references public.shops(id),
  actor_id  uuid not null references public.profiles(id),
  action    text not null,
  entity    text not null,
  entity_id uuid,
  detail    jsonb,
  at        timestamptz not null default now()
);
create index audit_log_shop_at on public.audit_log (shop_id, at desc);

-- the platform's starting values for a new company; filled by the next migration
create table public.platform_defaults (
  key   text primary key,
  value jsonb not null
);

-- ============================================================ nothing points across companies
-- Row rules check the row's own company; these check what it points at. A job
-- in one company can never name another company's customer, car, part or staff
-- member, whoever writes it, the app, a function or a mistake.
alter table public.parts                     add foreign key (shop_id, supplier_id)   references public.suppliers (shop_id, id);
alter table public.service_schedule_parts    add foreign key (shop_id, schedule_id)   references public.service_schedule (shop_id, id) on delete cascade;
alter table public.service_schedule_parts    add foreign key (shop_id, part_id)       references public.parts (shop_id, id);
alter table public.service_schedule_services add foreign key (shop_id, schedule_id)   references public.service_schedule (shop_id, id) on delete cascade;
alter table public.service_schedule_services add foreign key (shop_id, service_id)    references public.services (shop_id, id);
alter table public.vehicles                  add foreign key (shop_id, customer_id)   references public.customers (shop_id, id) on delete cascade;
alter table public.vehicle_service_records   add foreign key (shop_id, vehicle_id)    references public.vehicles (shop_id, id) on delete cascade;
alter table public.vehicle_service_records   add foreign key (shop_id, schedule_id)   references public.service_schedule (shop_id, id);
alter table public.vehicle_service_records   add foreign key (shop_id, recorded_by)   references public.profiles (shop_id, id);
alter table public.purchase_orders           add foreign key (shop_id, supplier_id)   references public.suppliers (shop_id, id);
alter table public.purchase_orders           add foreign key (shop_id, created_by)    references public.profiles (shop_id, id);
alter table public.purchase_orders           add foreign key (shop_id, received_by)   references public.profiles (shop_id, id);
alter table public.po_items                  add foreign key (shop_id, po_id)         references public.purchase_orders (shop_id, id) on delete cascade;
alter table public.po_items                  add foreign key (shop_id, part_id)       references public.parts (shop_id, id);
alter table public.stock_movements           add foreign key (shop_id, part_id)       references public.parts (shop_id, id);
alter table public.stock_movements           add foreign key (shop_id, actor_id)      references public.profiles (shop_id, id);
alter table public.orders                    add foreign key (shop_id, customer_id)   references public.customers (shop_id, id);
alter table public.orders                    add foreign key (shop_id, vehicle_id)    references public.vehicles (shop_id, id);
alter table public.orders                    add foreign key (vehicle_id, customer_id) references public.vehicles (id, customer_id);
alter table public.orders                    add foreign key (shop_id, advisor_id)    references public.profiles (shop_id, id);
alter table public.orders                    add foreign key (shop_id, technician_id) references public.profiles (shop_id, id);
alter table public.inspection_items          add foreign key (shop_id, order_id)      references public.orders (shop_id, id) on delete cascade;
alter table public.order_items               add foreign key (shop_id, order_id)      references public.orders (shop_id, id) on delete cascade;
alter table public.order_items               add foreign key (shop_id, part_id)       references public.parts (shop_id, id);
alter table public.order_items               add foreign key (shop_id, service_id)    references public.services (shop_id, id);
alter table public.order_items               add foreign key (shop_id, added_by)      references public.profiles (shop_id, id);
alter table public.job_notes                 add foreign key (shop_id, order_id)      references public.orders (shop_id, id) on delete cascade;
alter table public.job_notes                 add foreign key (shop_id, author_id)     references public.profiles (shop_id, id);
alter table public.order_events              add foreign key (shop_id, order_id)      references public.orders (shop_id, id) on delete cascade;
alter table public.order_events              add foreign key (shop_id, actor_id)      references public.profiles (shop_id, id);
alter table public.payments                  add foreign key (shop_id, order_id)      references public.orders (shop_id, id);
alter table public.payments                  add foreign key (shop_id, settled_by)    references public.profiles (shop_id, id);
alter table public.follow_ups                add foreign key (shop_id, customer_id)   references public.customers (shop_id, id) on delete cascade;
alter table public.follow_ups                add foreign key (shop_id, created_by)    references public.profiles (shop_id, id);
alter table public.follow_ups                add foreign key (shop_id, source_order_id) references public.orders (shop_id, id);
alter table public.audit_log                 add foreign key (shop_id, actor_id)      references public.profiles (shop_id, id);

-- ============================================================ who is asking
-- Read from the caller's profile on every statement, so a deactivated user or a
-- changed role takes effect at once. Security definer so the lookup itself is
-- not filtered by the policies it serves.
create or replace function private.shop_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.shop_id from public.profiles p where p.id = auth.uid() and p.active
$$;

create or replace function private.app_role() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role from public.profiles p where p.id = auth.uid() and p.active), 'none')
$$;

-- The company's own matrix decides; the owner always can, as in the app.
create or replace function private.can(p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when private.app_role() = 'owner' then true
    when private.app_role() = 'none' then false
    else coalesce((select (s.perms -> private.app_role() ->> p_perm)::boolean
                     from public.shop_settings s where s.shop_id = private.shop_id()), false)
  end
$$;

-- A job is visible to someone with "all", or to its own technician and advisor.
create or replace function private.order_visible(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o
                  where o.id = p_order and o.shop_id = private.shop_id()
                    and (private.can('all') or o.technician_id = auth.uid() or o.advisor_id = auth.uid()))
$$;

-- A customer is visible with "all", or when one of their jobs is the caller's.
create or replace function private.customer_visible(p_customer uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can('all') or exists (select 1 from public.orders o
           where o.customer_id = p_customer and o.shop_id = private.shop_id()
             and (o.technician_id = auth.uid() or o.advisor_id = auth.uid()))
$$;

-- The next job, PO or invoice code, skipping any already used, as the app does.
create or replace function private.next_code(p_shop uuid, p_kind text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v_prefix text; v_next integer; v_code text;
begin
  select prefix, next into v_prefix, v_next from public.counters where shop_id = p_shop and kind = p_kind for update;
  if not found then raise exception 'no % counter for this workshop', p_kind; end if;
  loop
    v_code := v_prefix || v_next;
    v_next := v_next + 1;
    exit when not exists (
      select 1 from public.orders where shop_id = p_shop and code = v_code and p_kind = 'order'
      union all select 1 from public.purchase_orders where shop_id = p_shop and code = v_code and p_kind = 'po');
  end loop;
  update public.counters set next = v_next where shop_id = p_shop and kind = p_kind;
  return v_code;
end $$;

revoke all on all functions in schema private from public, anon;
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;
revoke execute on function private.next_code(uuid, text) from authenticated;   -- only the check-in and PO functions take numbers

-- ============================================================ guards the policies cannot express
-- Settings: the matrix is the owner's; details are "staff"; lists, money and timings are "config".
create or replace function private.guard_settings() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.shop_id is distinct from old.shop_id then raise exception 'a workshop''s settings cannot move to another workshop'; end if;
  if new.perms is distinct from old.perms and private.app_role() <> 'owner' then
    raise exception 'only the owner changes what each role may do';
  end if;
  if (new.app_name, new.address, new.phone, new.reg_no, new.quote_terms, new.report_note)
     is distinct from (old.app_name, old.address, old.phone, old.reg_no, old.quote_terms, old.report_note)
     and not private.can('staff') then
    raise exception 'only the owner changes the workshop''s name, details and paperwork';
  end if;
  if (new.color, new.currency, new.tax_label, new.tax_rate, new.lists, new.timings, new.area_words)
     is distinct from (old.color, old.currency, old.tax_label, old.tax_rate, old.lists, old.timings, old.area_words)
     and not private.can('config') then
    raise exception 'lists, timings and money rules need the config permission';
  end if;
  return new;
end $$;
create trigger shop_settings_guard before update on public.shop_settings
  for each row execute function private.guard_settings();

-- Staff: nobody changes their own role or switches themselves off; nobody leaves their company.
create or replace function private.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.shop_id is distinct from old.shop_id then raise exception 'staff cannot move between workshops'; end if;
  if new.id = auth.uid() and (new.role is distinct from old.role or new.active is distinct from old.active) then
    raise exception 'you cannot change your own role or deactivate yourself';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function private.guard_profile();

-- Parts: counting stock is "purchase", changing a price or cost is "cost".
create or replace function private.guard_part() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.shop_id is distinct from old.shop_id then raise exception 'a part cannot move to another workshop'; end if;
  if (new.cost_cents, new.price_cents) is distinct from (old.cost_cents, old.price_cents) and not private.can('cost') then
    raise exception 'changing a price or cost needs the cost permission';
  end if;
  return new;
end $$;
create trigger parts_guard before update on public.parts
  for each row execute function private.guard_part();

-- Jobs: pricing and sending need "edit"; what a job is for never changes.
create or replace function private.guard_order() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.shop_id, new.number, new.code, new.customer_id, new.vehicle_id, new.created_at)
     is distinct from (old.shop_id, old.number, old.code, old.customer_id, old.vehicle_id, old.created_at) then
    raise exception 'a job''s number, customer and car cannot change';
  end if;
  if (new.discount_cents, new.quote_status) is distinct from (old.discount_cents, old.quote_status) and not private.can('edit') then
    raise exception 'discounts and sending the quote need the edit permission';
  end if;
  return new;
end $$;
create trigger orders_guard before update on public.orders
  for each row execute function private.guard_order();

-- ============================================================ Row Level Security
alter table public.shops                     enable row level security;
alter table public.shop_settings             enable row level security;
alter table public.profiles                  enable row level security;
alter table public.counters                  enable row level security;
alter table public.services                  enable row level security;
alter table public.suppliers                 enable row level security;
alter table public.parts                     enable row level security;
alter table public.service_schedule          enable row level security;
alter table public.service_schedule_parts    enable row level security;
alter table public.service_schedule_services enable row level security;
alter table public.customers                 enable row level security;
alter table public.vehicles                  enable row level security;
alter table public.vehicle_service_records   enable row level security;
alter table public.purchase_orders           enable row level security;
alter table public.po_items                  enable row level security;
alter table public.stock_movements           enable row level security;
alter table public.orders                    enable row level security;
alter table public.inspection_items          enable row level security;
alter table public.order_items               enable row level security;
alter table public.job_notes                 enable row level security;
alter table public.order_events              enable row level security;
alter table public.payments                  enable row level security;
alter table public.follow_ups                enable row level security;
alter table public.audit_log                 enable row level security;
alter table public.platform_defaults         enable row level security;

-- The visitor who has not signed in gets nothing at all.
revoke all on all tables in schema public from anon;

-- Every policy starts with "this company". (select …) lets Postgres work the
-- caller out once per query instead of once per row.
create policy shops_read   on public.shops for select to authenticated using (id = (select private.shop_id()));
create policy shops_rename on public.shops for update to authenticated
  using (id = (select private.shop_id()) and (select private.can('staff'))) with check (id = (select private.shop_id()));

create policy settings_read   on public.shop_settings for select to authenticated using (shop_id = (select private.shop_id()));
create policy settings_update on public.shop_settings for update to authenticated
  using (shop_id = (select private.shop_id()) and ((select private.can('config')) or (select private.can('staff'))))
  with check (shop_id = (select private.shop_id()));

create policy profiles_read  on public.profiles for select to authenticated using (shop_id = (select private.shop_id()));
create policy profiles_add   on public.profiles for insert to authenticated with check (shop_id = (select private.shop_id()) and (select private.can('staff')));
create policy profiles_edit  on public.profiles for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('staff'))) with check (shop_id = (select private.shop_id()));

create policy counters_read on public.counters for select to authenticated using (shop_id = (select private.shop_id()));
create policy counters_edit on public.counters for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('staff'))) with check (shop_id = (select private.shop_id()));

create policy services_read  on public.services for select to authenticated using (shop_id = (select private.shop_id()));
create policy services_add   on public.services for insert to authenticated with check (shop_id = (select private.shop_id()) and (select private.can('config')));
create policy services_edit  on public.services for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('config'))) with check (shop_id = (select private.shop_id()));

create policy suppliers_read   on public.suppliers for select to authenticated using (shop_id = (select private.shop_id()));
create policy suppliers_add    on public.suppliers for insert to authenticated with check (shop_id = (select private.shop_id()) and (select private.can('suppliers')));
create policy suppliers_edit   on public.suppliers for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('suppliers'))) with check (shop_id = (select private.shop_id()));
create policy suppliers_remove on public.suppliers for delete to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('suppliers')));

create policy parts_read on public.parts for select to authenticated using (shop_id = (select private.shop_id()));
create policy parts_add  on public.parts for insert to authenticated with check (shop_id = (select private.shop_id()) and (select private.can('purchase')));
create policy parts_edit on public.parts for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('purchase'))) with check (shop_id = (select private.shop_id()));

create policy schedule_read on public.service_schedule for select to authenticated using (shop_id = (select private.shop_id()));
create policy schedule_add  on public.service_schedule for insert to authenticated with check (shop_id = (select private.shop_id()) and (select private.can('config')));
create policy schedule_edit on public.service_schedule for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('config'))) with check (shop_id = (select private.shop_id()));
create policy schedule_remove on public.service_schedule for delete to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('config')));
create policy ssp_read  on public.service_schedule_parts for select to authenticated using (shop_id = (select private.shop_id()));
create policy ssp_write on public.service_schedule_parts for all to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('config')))
  with check (shop_id = (select private.shop_id()) and (select private.can('config')));
create policy sss_read  on public.service_schedule_services for select to authenticated using (shop_id = (select private.shop_id()));
create policy sss_write on public.service_schedule_services for all to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('config')))
  with check (shop_id = (select private.shop_id()) and (select private.can('config')));

create policy customers_read on public.customers for select to authenticated
  using (shop_id = (select private.shop_id()) and private.customer_visible(id));
create policy customers_add  on public.customers for insert to authenticated
  with check (shop_id = (select private.shop_id()) and ((select private.can('edit')) or (select private.can('checkin'))));
create policy customers_edit on public.customers for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('edit'))) with check (shop_id = (select private.shop_id()));

create policy vehicles_read on public.vehicles for select to authenticated
  using (shop_id = (select private.shop_id()) and private.customer_visible(customer_id));
create policy vehicles_add  on public.vehicles for insert to authenticated
  with check (shop_id = (select private.shop_id()) and ((select private.can('edit')) or (select private.can('checkin'))));
create policy vehicles_edit on public.vehicles for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('checkin')) and private.customer_visible(customer_id))
  with check (shop_id = (select private.shop_id()));

create policy vsr_read  on public.vehicle_service_records for select to authenticated
  using (shop_id = (select private.shop_id()) and exists (select 1 from public.vehicles v where v.id = vehicle_id and private.customer_visible(v.customer_id)));
create policy vsr_write on public.vehicle_service_records for all to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('checkin')))
  with check (shop_id = (select private.shop_id()) and (select private.can('checkin')) and recorded_by = (select auth.uid()));

create policy po_read  on public.purchase_orders for select to authenticated using (shop_id = (select private.shop_id()) and (select private.can('purchase')));
create policy poi_read on public.po_items for select to authenticated using (shop_id = (select private.shop_id()) and (select private.can('purchase')));
create policy movements_read on public.stock_movements for select to authenticated using (shop_id = (select private.shop_id()) and (select private.can('purchase')));

-- Jobs are opened by the check-in function, never by a bare insert.
create policy orders_read on public.orders for select to authenticated
  using (shop_id = (select private.shop_id()) and ((select private.can('all')) or technician_id = (select auth.uid()) or advisor_id = (select auth.uid())));
create policy orders_edit on public.orders for update to authenticated
  using (shop_id = (select private.shop_id()) and ((select private.can('all')) or technician_id = (select auth.uid()) or advisor_id = (select auth.uid())))
  with check (shop_id = (select private.shop_id()));

create policy inspection_read on public.inspection_items for select to authenticated using (private.order_visible(order_id));
create policy inspection_mark on public.inspection_items for update to authenticated
  using (private.order_visible(order_id)) with check (shop_id = (select private.shop_id()));
create policy items_read on public.order_items for select to authenticated using (private.order_visible(order_id));

create policy notes_read on public.job_notes for select to authenticated using (private.order_visible(order_id));
create policy notes_add  on public.job_notes for insert to authenticated
  with check (shop_id = (select private.shop_id()) and author_id = (select auth.uid()) and private.order_visible(order_id)
              and exists (select 1 from public.orders o where o.id = order_id and o.stage not in ('completed','declined')));
create policy events_read on public.order_events for select to authenticated using (private.order_visible(order_id));

create policy payments_read on public.payments for select to authenticated
  using (shop_id = (select private.shop_id()) and ((select private.can('pay')) or (select private.can('revenue'))));

create policy followups_read on public.follow_ups for select to authenticated using (shop_id = (select private.shop_id()) and (select private.can('edit')));
create policy followups_add  on public.follow_ups for insert to authenticated
  with check (shop_id = (select private.shop_id()) and (select private.can('edit')) and created_by = (select auth.uid()));
create policy followups_edit on public.follow_ups for update to authenticated
  using (shop_id = (select private.shop_id()) and (select private.can('edit'))) with check (shop_id = (select private.shop_id()));

create policy audit_add  on public.audit_log for insert to authenticated
  with check (shop_id = (select private.shop_id()) and actor_id = (select auth.uid()));
create policy audit_read on public.audit_log for select to authenticated
  using (shop_id = (select private.shop_id()) and (select private.app_role()) = 'owner');

create policy defaults_read on public.platform_defaults for select to authenticated using (true);
revoke insert, update, delete on public.platform_defaults from authenticated;
revoke update, delete on public.audit_log, public.order_events from authenticated;

-- ============================================================ cost and price, hidden properly
-- Row rules cannot hide a column, so the columns themselves are withheld from
-- every signed-in user, and handed back only through functions that check the
-- company's matrix: price with "price", cost with "cost".
revoke select on public.parts, public.services, public.order_items, public.po_items from authenticated;
grant select (id, shop_id, sku, name, category, stock, reserved, reorder_at, supplier_id, zone, image_path) on public.parts to authenticated;
grant select (id, shop_id, name, active) on public.services to authenticated;
grant select (id, shop_id, order_id, kind, part_id, service_id, name, qty, approved, needs_price, answers_finding, added_by) on public.order_items to authenticated;
grant select (id, shop_id, po_id, part_id, qty) on public.po_items to authenticated;

create or replace function public.part_prices()
returns table (part_id uuid, price_cents integer, cost_cents integer)
language sql stable security definer set search_path = '' as $$
  select p.id,
         case when private.can('price') then p.price_cents end,
         case when private.can('cost')  then p.cost_cents end
    from public.parts p where p.shop_id = private.shop_id()
$$;
create or replace function public.service_prices()
returns table (service_id uuid, price_cents integer, cost_cents integer)
language sql stable security definer set search_path = '' as $$
  select s.id,
         case when private.can('price') then s.price_cents end,
         case when private.can('cost')  then s.cost_cents end
    from public.services s where s.shop_id = private.shop_id()
$$;
create or replace function public.order_item_prices(p_order uuid)
returns table (item_id uuid, price_cents integer, cost_cents integer)
language sql stable security definer set search_path = '' as $$
  select i.id,
         case when private.can('price') then i.price_cents end,
         case when private.can('cost')  then i.cost_cents end
    from public.order_items i
   where i.order_id = p_order and private.order_visible(p_order)
$$;
create or replace function public.po_item_costs(p_po uuid)
returns table (item_id uuid, cost_cents integer)
language sql stable security definer set search_path = '' as $$
  select i.id, i.cost_cents from public.po_items i
   where i.po_id = p_po and i.shop_id = private.shop_id() and private.can('cost')
$$;

-- ============================================================ creating a workshop
-- The one write before anyone belongs to a company. The signed-in user becomes
-- the owner of a new workshop that starts from the platform's defaults, with or
-- without the sample parts catalogue (at zero stock), as the app's setup offers.
create or replace function public.create_shop(p_name text, p_owner_name text, p_username text default null, p_with_catalogue boolean default true)
returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_shop uuid; v_id uuid; d jsonb; x jsonb;
  v_svc jsonb := '{}'; v_sup jsonb := '{}'; v_pos integer := 0;
begin
  if v_uid is null then raise exception 'sign in first'; end if;
  -- A company is only created once its owner has confirmed their email address.
  if not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'confirm your email address first';
  end if;
  if exists (select 1 from public.profiles where id = v_uid) then raise exception 'this account already belongs to a workshop'; end if;
  p_name := btrim(coalesce(p_name, '')); p_owner_name := btrim(coalesce(p_owner_name, ''));
  if p_name = '' or char_length(p_name) > 24 then raise exception 'the workshop name must be 1 to 24 characters'; end if;
  if p_owner_name = '' then raise exception 'give the owner''s name'; end if;

  select jsonb_object_agg(key, value) into d from public.platform_defaults;
  if d is null or not (d ? 'perms' and d ? 'lists' and d ? 'timings' and d ? 'schedule') then
    raise exception 'the platform defaults have not been loaded';
  end if;

  insert into public.shops (name) values (p_name) returning id into v_shop;
  insert into public.shop_settings (shop_id, app_name, currency, tax_label, tax_rate, perms, lists, timings, area_words)
  values (v_shop, p_name, d->'money'->>'currency', d->'money'->>'tax_label', (d->'money'->>'tax_rate')::numeric,
          d->'perms', d->'lists', d->'timings', coalesce(d->'area_words', '[]'));
  insert into public.counters (shop_id, kind, prefix, next) values
    (v_shop, 'order', coalesce(d->'numbering'->>'order', 'WO-'), 1001),
    (v_shop, 'po', coalesce(d->'numbering'->>'po', 'PO-'), 101),
    (v_shop, 'invoice', 'INV-', 1);
  insert into public.profiles (id, shop_id, full_name, username, role) values (v_uid, v_shop, p_owner_name, nullif(btrim(coalesce(p_username, '')), ''), 'owner');

  if p_with_catalogue then
    for x in select value from jsonb_array_elements(coalesce(d->'services', '[]')) loop
      insert into public.services (shop_id, name, price_cents, cost_cents)
      values (v_shop, x->>'name', (x->>'price_cents')::integer, (x->>'cost_cents')::integer) returning id into v_id;
      v_svc := v_svc || jsonb_build_object(x->>'key', v_id);
    end loop;
    for x in select value from jsonb_array_elements(coalesce(d->'catalogue'->'suppliers', '[]')) loop
      insert into public.suppliers (shop_id, name, phone) values (v_shop, x->>'name', coalesce(x->>'phone', '')) returning id into v_id;
      v_sup := v_sup || jsonb_build_object(x->>'key', v_id);
    end loop;
    for x in select value from jsonb_array_elements(coalesce(d->'catalogue'->'parts', '[]')) loop
      insert into public.parts (shop_id, sku, name, category, reorder_at, cost_cents, price_cents, supplier_id)
      values (v_shop, x->>'sku', x->>'name', x->>'category', (x->>'reorder_at')::integer,
              (x->>'cost_cents')::integer, (x->>'price_cents')::integer, (v_sup->>(x->>'supplier'))::uuid);
    end loop;
  end if;

  -- The schedule's intervals always come; what counts as doing each item only with the catalogue.
  for x in select value from jsonb_array_elements(d->'schedule') loop
    v_pos := v_pos + 1;
    insert into public.service_schedule (shop_id, name, zone, car_part, every_km, every_months, on_condition, position)
    values (v_shop, x->>'name', x->>'zone', coalesce(x->>'car_part', ''), (x->>'every_km')::integer,
            (x->>'every_months')::integer, coalesce((x->>'on_condition')::boolean, false), v_pos)
    returning id into v_id;
    if p_with_catalogue then
      insert into public.service_schedule_parts (shop_id, schedule_id, part_id)
        select v_shop, v_id, p.id from public.parts p
         where p.shop_id = v_shop and p.sku in (select jsonb_array_elements_text(coalesce(x->'parts', '[]')));
      insert into public.service_schedule_services (shop_id, schedule_id, service_id)
        select v_shop, v_id, (v_svc->>t.k)::uuid from jsonb_array_elements_text(coalesce(x->'services', '[]')) as t(k) where v_svc ? t.k;
    end if;
  end loop;

  insert into public.audit_log (shop_id, actor_id, action, entity, entity_id, detail)
  values (v_shop, v_uid, 'create', 'shop', v_shop, jsonb_build_object('catalogue', p_with_catalogue));
  return v_shop;
end $$;

-- Only signed-in users call the API functions; nobody else.
revoke all on function public.create_shop(text, text, text, boolean) from public, anon;
revoke all on function public.part_prices() from public, anon;
revoke all on function public.service_prices() from public, anon;
revoke all on function public.order_item_prices(uuid) from public, anon;
revoke all on function public.po_item_costs(uuid) from public, anon;
grant execute on function public.create_shop(text, text, text, boolean) to authenticated;
grant execute on function public.part_prices() to authenticated;
grant execute on function public.service_prices() to authenticated;
grant execute on function public.order_item_prices(uuid) to authenticated;
grant execute on function public.po_item_costs(uuid) to authenticated;


-- Generated by supabase/extract_defaults.js from the DEFAULT_* constants in index.html. Do not edit by hand.
insert into public.platform_defaults (key, value) values
  ('lists', '{"inspection":["Engine oil level and condition","Brake pads and discs","Tyres and tread depth","Battery health","Lights and signals","Suspension and steering","Coolant level","Wipers and washer","Air-con performance","Underbody and leaks"],"payment":["Card","Cash","PayNow","Bank transfer"],"categories":["Fluids","Filters","Brakes","Engine","Electrical","Suspension","Tyres","Accessories"],"adjustReasons":["Stock count","Damaged","Returned","Other"],"tiers":["Standard","Silver","Gold"],"followUps":["Insurance renewal","Road tax renewal","Service reminder","Check back on the quote"]}'::jsonb),
  ('timings', '{"followDeclined":14,"followFinding":30,"followService":180,"serviceKm":10000,"ageWarn":1,"ageLate":3,"stockLookback":90,"stockCover":45,"sessionHours":12,"maxAttempts":5,"lockSeconds":60,"discountCap":10,"quoteValidDays":14,"serviceSoon":80,"mileageStale":30,"lapsedVisits":2,"lapsedDays":120,"coverThin":21,"coverUrgent":10}'::jsonb),
  ('perms', '{"owner":{"cost":1,"price":1,"revenue":1,"purchase":1,"staff":1,"all":1,"edit":1,"discount":1,"approve":1,"pay":1,"checkin":1,"config":1,"additems":1,"suppliers":1},"manager":{"cost":1,"price":1,"revenue":1,"purchase":1,"staff":0,"all":1,"edit":1,"discount":1,"approve":1,"pay":1,"checkin":1,"config":1,"additems":1,"suppliers":1},"advisor":{"cost":0,"price":1,"revenue":0,"purchase":1,"staff":0,"all":1,"edit":1,"discount":0,"approve":1,"pay":1,"checkin":1,"config":0,"additems":1,"suppliers":0},"technician":{"cost":0,"price":0,"revenue":0,"purchase":0,"staff":0,"all":0,"edit":0,"discount":0,"approve":0,"pay":0,"checkin":1,"config":0,"additems":1,"suppliers":0}}'::jsonb),
  ('services', '[{"key":"sv1","name":"Minor service — oil and filter","price_cents":12000,"cost_cents":4500},{"key":"sv2","name":"Major service","price_cents":32000,"cost_cents":13000},{"key":"sv3","name":"Brake pad replacement, per axle","price_cents":9000,"cost_cents":2500},{"key":"sv4","name":"Brake fluid change","price_cents":7000,"cost_cents":1800},{"key":"sv5","name":"Wheel alignment","price_cents":8000,"cost_cents":2000},{"key":"sv6","name":"Tyre fitting and balancing, per wheel","price_cents":2500,"cost_cents":600},{"key":"sv7","name":"Battery replacement","price_cents":4000,"cost_cents":1000},{"key":"sv8","name":"Air-conditioning regas","price_cents":15000,"cost_cents":6000},{"key":"sv9","name":"Diagnostic check","price_cents":6000,"cost_cents":1500},{"key":"sv10","name":"Timing belt replacement","price_cents":45000,"cost_cents":18000}]'::jsonb),
  ('schedule', '[{"key":"sc1","name":"Engine oil and filter","zone":"engine","car_part":"oil","every_km":10000,"every_months":6,"on_condition":false,"parts":["OIL-5W30","OIL-0W20","FLT-OIL01"],"services":["sv1","sv2"]},{"key":"sc2","name":"Brake pads","zone":"brakes","car_part":"pads","every_km":40000,"every_months":0,"on_condition":true,"parts":["BRK-PADF1"],"services":["sv3"]},{"key":"sc3","name":"Brake fluid","zone":"brakes","car_part":"brakeFluid","every_km":40000,"every_months":24,"on_condition":false,"parts":["BRK-FLU01"],"services":["sv4"]},{"key":"sc4","name":"Tyres","zone":"tyres","car_part":"tyres","every_km":50000,"every_months":60,"on_condition":true,"parts":[],"services":["sv6"]},{"key":"sc5","name":"Wheel alignment","zone":"suspension","car_part":"alignment","every_km":10000,"every_months":12,"on_condition":false,"parts":[],"services":["sv5"]},{"key":"sc6","name":"Battery","zone":"battery","car_part":"battery","every_km":0,"every_months":24,"on_condition":true,"parts":["BAT-55B24"],"services":["sv7"]},{"key":"sc7","name":"Wiper blades","zone":"glass","car_part":"wipers","every_km":0,"every_months":6,"on_condition":true,"parts":["WPR-STD01"],"services":[]},{"key":"sc8","name":"Cabin air filter","zone":"cabin","car_part":"cabinFilter","every_km":10000,"every_months":12,"on_condition":false,"parts":["FLT-CAB01"],"services":[]},{"key":"sc9","name":"Timing belt","zone":"engine","car_part":"belt","every_km":100000,"every_months":60,"on_condition":false,"parts":["BLT-TIM01"],"services":["sv10"]},{"key":"sc10","name":"Shock absorbers","zone":"suspension","car_part":"shocks","every_km":80000,"every_months":0,"on_condition":true,"parts":["SHK-ABS01"],"services":[]}]'::jsonb),
  ('area_words', '[["brakes",["brake","braking","handbrake","brake fluid","pad","brake pad","disc","rotor","caliper","abs","abs warning","abs light"]],["cabin",["cabin","cabin filter","cabin air filter","air-con","air con","aircon","air-conditioning","air conditioning","a/c","hvac","climate","heater","blower","refrigerant","regas","airbag","airbag light","seat belt","seatbelt"]],["glass",["wiper","wiper blade","washer","windscreen","windshield","glass","mirror"]],["lights",["light","lamp","bulb","signal","indicator","headlight","headlamp","tail light","brake light","fog light"]],["battery",["battery","batteries","alternator","starter","charging","electrical","electric","fuse"]],["cooling",["coolant","coolant leak","radiator","thermostat","water pump","cooling","antifreeze","overheating"]],["suspension",["suspension","steering","power steering","shock","shock absorber","absorber","strut","spring","bush","alignment","wheel alignment","align","tie rod","ball joint","damper"]],["tyres",["tyre","tire","tread","wheel","rim","puncture","balancing"]],["underbody",["underbody","fuel tank","exhaust","muffler","silencer","catalytic converter","chassis","undercarriage"]],["engine",["engine","check engine","engine light","oil","oil leak","oil light","oil pressure","filter","oil filter","air filter","timing","timing belt","belt","spark plug","plug","ignition","gasket","injector","throttle","intake","sensor","fuel","fluid","valve","transmission","gearbox","clutch","cvt","atf"]]]'::jsonb),
  ('paperwork', '{"quoteTerms":"Prices include parts and labour for the work listed above. Anything found once work is under way will be quoted separately and needs your approval before we proceed.","reportNote":"Intervals are this workshop''s, set for local driving, where heat and stop-start traffic wear oil, filters, batteries and wipers faster; your car''s handbook has the final word. Parts marked to check are replaced when they measure worn, not on a date. We recommend new tyres at about 3 mm of tread, well before the legal minimum."}'::jsonb),
  ('numbering', '{"order":"WO-","po":"PO-"}'::jsonb),
  ('money', '{"currency":"$","tax_label":"GST","tax_rate":0}'::jsonb),
  ('catalogue', '{"suppliers":[{"key":"sp1","name":"Castrol Lubricants SG","phone":"6123 4455"},{"key":"sp2","name":"AutoParts Hub","phone":"6789 1100"},{"key":"sp3","name":"Brakeline Supply","phone":"6555 2020"}],"parts":[{"sku":"OIL-5W30","name":"5W-30 synthetic oil, 4L","category":"Fluids","reorder_at":15,"cost_cents":3400,"price_cents":6000,"supplier":"sp1"},{"sku":"OIL-0W20","name":"0W-20 synthetic oil, 4L","category":"Fluids","reorder_at":10,"cost_cents":4000,"price_cents":7200,"supplier":"sp1"},{"sku":"FLT-OIL01","name":"Oil filter, universal","category":"Filters","reorder_at":12,"cost_cents":800,"price_cents":2000,"supplier":"sp2"},{"sku":"FLT-CAB01","name":"Cabin air filter","category":"Filters","reorder_at":10,"cost_cents":1800,"price_cents":4500,"supplier":"sp2"},{"sku":"BRK-PADF1","name":"Brake pad set, front","category":"Brakes","reorder_at":6,"cost_cents":8000,"price_cents":18000,"supplier":"sp3"},{"sku":"BRK-FLU01","name":"Brake fluid DOT4, 1L","category":"Brakes","reorder_at":8,"cost_cents":1200,"price_cents":3500,"supplier":"sp3"},{"sku":"BLT-TIM01","name":"Timing belt kit","category":"Engine","reorder_at":4,"cost_cents":19000,"price_cents":42000,"supplier":"sp2"},{"sku":"BAT-55B24","name":"Battery 55B24L","category":"Electrical","reorder_at":4,"cost_cents":9500,"price_cents":18500,"supplier":"sp2"},{"sku":"WPR-STD01","name":"Wiper blade set","category":"Accessories","reorder_at":10,"cost_cents":1200,"price_cents":3500,"supplier":"sp2"},{"sku":"SHK-ABS01","name":"Shock absorber, pair","category":"Suspension","reorder_at":4,"cost_cents":17000,"price_cents":38000,"supplier":"sp2"}]}'::jsonb)
on conflict (key) do update set value = excluded.value;

-- Part and car photos: one private bucket, one folder per company
-- (shop-files/<shop_id>/parts/<part_id>.jpg, shop-files/<shop_id>/vehicles/<vehicle_id>.jpg).
-- A signed-in user reads and writes only their own company's folder.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-files', 'shop-files', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy shop_files_read on storage.objects for select to authenticated
  using (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);
create policy shop_files_add on storage.objects for insert to authenticated
  with check (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);
create policy shop_files_replace on storage.objects for update to authenticated
  using (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text)
  with check (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);
create policy shop_files_remove on storage.objects for delete to authenticated
  using (bucket_id = 'shop-files' and (storage.foldername(name))[1] = (select private.shop_id())::text);


-- NEXAUTO isolation suite: two companies, an owner each and a technician in one,
-- checked against every table. It creates its own test users and companies and
-- must run inside a transaction that is never committed: the runner ends it
-- with an error carrying the results, so nothing it made is kept.

create temp table _checks (name text, ok boolean, detail text, at timestamptz default clock_timestamp());
create temp table _ids (k text primary key, id uuid);
grant select, insert on _checks, _ids to authenticated;

insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('00000000-0000-4000-8000-0000000000a1', 'owner.a@isolation.test', now(), 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000b1', 'owner.b@isolation.test', now(), 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000c1', 'tech.c@isolation.test',  now(), 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000000d1', 'owner.d@isolation.test', null,  'authenticated', 'authenticated');

-- ---------------------------------------------------------------- companies made the way the app will make them
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
insert into _ids select 'A', public.create_shop('Isolation A', 'Owner A', 'owner.a', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
insert into _ids select 'B', public.create_shop('Isolation B', 'Owner B', 'owner.b', false);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000d1","role":"authenticated"}', true);
do $$ begin
  perform public.create_shop('Isolation D', 'Owner D');
  insert into _checks (name, ok, detail) values ('An unconfirmed email cannot create a company', false, 'it was created');
exception when others then
  insert into _checks (name, ok, detail) values ('An unconfirmed email cannot create a company', sqlerrm like '%confirm your email%', sqlerrm);
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
do $$ begin
  perform public.create_shop('Isolation A2', 'Owner A');
  insert into _checks (name, ok, detail) values ('One account cannot start a second company', false, 'it was created');
exception when others then
  insert into _checks (name, ok, detail) values ('One account cannot start a second company', sqlerrm like '%already belongs%', sqlerrm);
end $$;
reset role;

-- ---------------------------------------------------------------- the same kinds of record in both companies
insert into public.profiles (id, shop_id, full_name, username, role)
  select '00000000-0000-4000-8000-0000000000c1', id, 'Tech C', 'tech.c', 'technician' from _ids where k = 'A';
insert into public.customers (id, shop_id, name, phone, tier) values
  ('a0000000-0000-4000-8000-000000000001', (select id from _ids where k = 'A'), 'Customer of A', '9000 0001', 'Standard'),
  ('a0000000-0000-4000-8000-000000000011', (select id from _ids where k = 'A'), 'Second customer of A', '9000 0011', 'Standard'),
  ('b0000000-0000-4000-8000-000000000001', (select id from _ids where k = 'B'), 'Customer of B', '9000 0001', 'Standard');
insert into public.vehicles (id, shop_id, customer_id, plate, model) values
  ('a0000000-0000-4000-8000-000000000002', (select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000001', 'SGP 1 A', 'Honda Jazz'),
  ('a0000000-0000-4000-8000-000000000012', (select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000011', 'SGP 2 A', 'Toyota Vios'),
  ('b0000000-0000-4000-8000-000000000002', (select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000001', 'SGP 1 A', 'Mazda 3');
insert into public.orders (id, shop_id, number, code, customer_id, vehicle_id, advisor_id, technician_id, mileage) values
  ('a0000000-0000-4000-8000-000000000003', (select id from _ids where k = 'A'), 1001, 'WO-1001', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000c1', 50000),
  ('a0000000-0000-4000-8000-000000000004', (select id from _ids where k = 'A'), 1002, 'WO-1002', 'a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 60000),
  ('b0000000-0000-4000-8000-000000000003', (select id from _ids where k = 'B'), 1001, 'WO-1001', 'b0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000b1', 70000);
insert into public.inspection_items (shop_id, order_id, position, name) values
  ((select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000003', 1, 'Brake pads and discs'),
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000003', 1, 'Brake pads and discs');
insert into public.order_items (shop_id, order_id, kind, name, qty, price_cents, cost_cents) values
  ((select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000003', 'labor', 'Oil service', 1, 8000, 2000),
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000003', 'labor', 'Oil service', 1, 9000, 2500);
insert into public.job_notes (shop_id, order_id, author_id, body) values
  ((select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a1', 'Note in A'),
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000b1', 'Note in B');
insert into public.order_events (shop_id, order_id, actor_id, text) values
  ((select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a1', 'Checked in'),
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000b1', 'Checked in');
insert into public.payments (shop_id, order_id, method, amount_cents, settled, settled_at) values
  ((select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000004', 'Card', 8000, true, now()),
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000003', 'Card', 9000, true, now());
insert into public.follow_ups (shop_id, customer_id, kind, text, due_at) values
  ((select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000001', 'custom', 'Road tax renewal', now() + interval '7 days'),
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000001', 'custom', 'Road tax renewal', now() + interval '7 days');
insert into public.suppliers (id, shop_id, name) values
  ('b0000000-0000-4000-8000-000000000005', (select id from _ids where k = 'B'), 'Supplier of B');
insert into public.parts (id, shop_id, sku, name, category, stock, cost_cents, price_cents, supplier_id) values
  ('b0000000-0000-4000-8000-000000000006', (select id from _ids where k = 'B'), 'OIL-5W30', 'Oil of B', 'Fluids', 5, 3400, 6000, 'b0000000-0000-4000-8000-000000000005');
insert into public.purchase_orders (id, shop_id, number, code, supplier_id, created_by) values
  ('b0000000-0000-4000-8000-000000000007', (select id from _ids where k = 'B'), 101, 'PO-101', 'b0000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-0000000000b1');
insert into public.po_items (shop_id, po_id, part_id, qty, cost_cents) values
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000006', 3, 3400);
insert into public.stock_movements (shop_id, part_id, qty, kind, actor_id) values
  ((select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000006', 5, 'receive', '00000000-0000-4000-8000-0000000000b1');
insert into public.vehicle_service_records (shop_id, vehicle_id, schedule_id, done_on, recorded_by)
  select s.shop_id, v.id, s.id, current_date, case when s.shop_id = (select id from _ids where k = 'A') then '00000000-0000-4000-8000-0000000000a1'::uuid else '00000000-0000-4000-8000-0000000000b1'::uuid end
    from public.vehicles v join lateral (select * from public.service_schedule x where x.shop_id = v.shop_id order by position limit 1) s on true
   where v.id in ('a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002');

-- ---------------------------------------------------------------- what each person can see
-- A helper used as each user: every company table must hold only their own company's rows.
create or replace function pg_temp.foreign_rows(p_who text, p_mine uuid) returns void language plpgsql as $$
declare t text; n bigint;
begin
  foreach t in array array['shop_settings','profiles','counters','services','suppliers','parts','service_schedule',
    'service_schedule_parts','service_schedule_services','customers','vehicles','vehicle_service_records',
    'purchase_orders','po_items','stock_movements','orders','inspection_items','order_items','job_notes',
    'order_events','payments','follow_ups','audit_log'] loop
    execute format('select count(*) from public.%I where shop_id <> $1', t) into n using p_mine;
    insert into _checks (name, ok, detail) values (p_who || ' sees no other company''s ' || t, n = 0, n || ' rows from another company');
  end loop;
  select count(*) into n from public.shops where id <> p_mine;
  insert into _checks (name, ok, detail) values (p_who || ' sees no other company at all', n = 0, n || ' other companies');
end $$;
grant execute on function pg_temp.foreign_rows(text, uuid) to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1","role":"authenticated"}', true);
select pg_temp.foreign_rows('Owner of A', (select id from _ids where k = 'A'));
insert into _checks (name, ok, detail)
  select 'Owner of A sees their own ' || t, n = expected, n || ' of ' || expected from (values
    ('settings', (select count(*) from public.shop_settings), 1),
    ('staff', (select count(*) from public.profiles), 2),
    ('number counters', (select count(*) from public.counters), 3),
    ('labour prices', (select count(*) from public.services), 10),
    ('parts', (select count(*) from public.parts), 10),
    ('suppliers', (select count(*) from public.suppliers), 3),
    ('schedule items', (select count(*) from public.service_schedule), 10),
    ('customers', (select count(*) from public.customers), 2),
    ('jobs', (select count(*) from public.orders), 2)
  ) v (t, n, expected);
do $$ declare n int; mine uuid := (select id from _ids where k = 'A'); theirs uuid := (select id from _ids where k = 'B'); begin
  update public.customers set name = 'Changed by A' where id = 'b0000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  insert into _checks (name, ok, detail) values ('Owner of A cannot change another company''s customer', n = 0, n || ' rows changed');
  delete from public.suppliers where shop_id = theirs;
  get diagnostics n = row_count;
  insert into _checks (name, ok, detail) values ('Owner of A cannot delete another company''s supplier', n = 0, n || ' rows deleted');
  update public.orders set complaint = 'Changed by A' where id = 'b0000000-0000-4000-8000-000000000003';
  get diagnostics n = row_count;
  insert into _checks (name, ok, detail) values ('Owner of A cannot change another company''s job', n = 0, n || ' rows changed');
  begin
    insert into public.customers (shop_id, name, phone, tier) values (theirs, 'Planted by A', '9999 9999', 'Standard');
    insert into _checks (name, ok, detail) values ('Owner of A cannot add a customer to another company', false, 'it was added');
  exception when others then
    insert into _checks (name, ok, detail) values ('Owner of A cannot add a customer to another company', sqlstate = '42501', sqlstate || ' ' || sqlerrm);
  end;
  begin
    insert into public.vehicles (shop_id, customer_id, plate, model) values (mine, 'b0000000-0000-4000-8000-000000000001', 'PLANT 1', 'Planted');
    insert into _checks (name, ok, detail) values ('A car cannot be filed under another company''s customer', false, 'it was added');
  exception when others then
    insert into _checks (name, ok, detail) values ('A car cannot be filed under another company''s customer', sqlstate in ('23503','42501'), sqlstate || ' ' || sqlerrm);
  end;
  begin
    insert into public.job_notes (shop_id, order_id, author_id, body) values (mine, 'b0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a1', 'Planted by A');
    insert into _checks (name, ok, detail) values ('A note cannot be put on another company''s job', false, 'it was added');
  exception when others then
    insert into _checks (name, ok, detail) values ('A note cannot be put on another company''s job', sqlstate in ('23503','42501'), sqlstate || ' ' || sqlerrm);
  end;
  begin
    insert into public.follow_ups (shop_id, customer_id, kind, text, due_at, created_by) values (mine, 'b0000000-0000-4000-8000-000000000001', 'custom', 'Planted by A', now(), '00000000-0000-4000-8000-0000000000a1');
    insert into _checks (name, ok, detail) values ('A follow-up cannot name another company''s customer', false, 'it was added');
  exception when others then
    insert into _checks (name, ok, detail) values ('A follow-up cannot name another company''s customer', sqlstate in ('23503','42501'), sqlstate || ' ' || sqlerrm);
  end;
  begin
    update public.shop_settings set shop_id = theirs where shop_id = mine;
    insert into _checks (name, ok, detail) values ('Settings cannot be moved into another company', false, 'they moved');
  exception when others then
    insert into _checks (name, ok, detail) values ('Settings cannot be moved into another company', sqlstate in ('P0001','42501','23503'), sqlstate || ' ' || sqlerrm);
  end;
  begin
    perform p.cost_cents from public.parts p limit 1;
    insert into _checks (name, ok, detail) values ('Cost is never read straight from the parts table', false, 'it was readable');
  exception when insufficient_privilege then
    insert into _checks (name, ok, detail) values ('Cost is never read straight from the parts table', true, sqlerrm);
  end;
end $$;
insert into _checks (name, ok, detail)
  select 'The owner gets prices and costs through the checked function, own parts only', count(*) = 10 and count(cost_cents) = 10 and count(price_cents) = 10,
         count(*) || ' parts, ' || count(cost_cents) || ' with cost' from public.part_prices();

-- the technician in company A
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1","role":"authenticated"}', true);
select pg_temp.foreign_rows('Technician of A', (select id from _ids where k = 'A'));
insert into _checks (name, ok, detail)
  select 'The technician sees only the job assigned to them', count(*) = 1 and bool_and(id = 'a0000000-0000-4000-8000-000000000003'), count(*) || ' jobs' from public.orders;
insert into _checks (name, ok, detail)
  select 'The technician sees only that job''s customer', count(*) = 1, count(*) || ' customers' from public.customers;
insert into _checks (name, ok, detail)
  select 'The technician gets no prices and no costs', count(*) filter (where price_cents is not null or cost_cents is not null) = 0, count(*) || ' parts listed' from public.part_prices();
insert into _checks (name, ok, detail)
  select 'The technician sees no payments', count(*) = 0, count(*) || ' payments' from public.payments;
insert into _checks (name, ok, detail)
  select 'The technician sees no follow-ups', count(*) = 0, count(*) || ' follow-ups' from public.follow_ups;
do $$ declare n int; begin
  update public.shop_settings set tax_rate = 50;
  get diagnostics n = row_count;
  insert into _checks (name, ok, detail) values ('The technician cannot change the workshop''s settings', n = 0, n || ' rows changed');
  update public.profiles set role = 'owner' where id = auth.uid();
  get diagnostics n = row_count;
  insert into _checks (name, ok, detail) values ('The technician cannot make themselves owner', n = 0, n || ' rows changed');
end $$;

-- the owner of company B
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select pg_temp.foreign_rows('Owner of B', (select id from _ids where k = 'B'));
insert into _checks (name, ok, detail)
  select 'A company started without the catalogue has no parts or labour prices', (select count(*) from public.parts) = 1 and (select count(*) from public.services) = 0,
         (select count(*) from public.parts) || ' parts (the one added in the test), ' || (select count(*) from public.services) || ' prices';
reset role;

-- ---------------------------------------------------------------- mismatches, even from the server side
do $$ begin
  insert into public.orders (shop_id, number, code, customer_id, vehicle_id, mileage)
    values ((select id from _ids where k = 'A'), 2000, 'WO-2000', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 1);
  insert into _checks (name, ok, detail) values ('Even the server cannot give a job another company''s car', false, 'it was saved');
exception when foreign_key_violation then
  insert into _checks (name, ok, detail) values ('Even the server cannot give a job another company''s car', true, sqlerrm);
end $$;
do $$ begin
  insert into public.orders (shop_id, number, code, customer_id, vehicle_id, mileage)
    values ((select id from _ids where k = 'A'), 2001, 'WO-2001', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000012', 1);
  insert into _checks (name, ok, detail) values ('A job''s car must belong to the job''s own customer', false, 'it was saved');
exception when foreign_key_violation then
  insert into _checks (name, ok, detail) values ('A job''s car must belong to the job''s own customer', true, sqlerrm);
end $$;
do $$ begin
  insert into public.order_items (shop_id, order_id, kind, part_id, name, qty)
    values ((select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000003', 'part', 'b0000000-0000-4000-8000-000000000006', 'Oil of B', 1);
  insert into _checks (name, ok, detail) values ('A job cannot use another company''s part', false, 'it was saved');
exception when foreign_key_violation then
  insert into _checks (name, ok, detail) values ('A job cannot use another company''s part', true, sqlerrm);
end $$;
do $$ begin
  insert into public.orders (shop_id, number, code, customer_id, vehicle_id, mileage)
    values ((select id from _ids where k = 'A'), 1003, 'WO-1003', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 1);
  insert into _checks (name, ok, detail) values ('A car cannot have two open jobs', false, 'it was saved');
exception when unique_violation then
  insert into _checks (name, ok, detail) values ('A car cannot have two open jobs', true, sqlerrm);
end $$;
insert into _checks (name, ok, detail)
  select 'Numbers, plates, phones and SKUs repeat across companies without clashing', count(*) = 2, count(*) || ' jobs numbered WO-1001'
    from public.orders where code = 'WO-1001';
insert into _checks (name, ok, detail)
  select 'Each company got its own numbering, starting at WO-1001 and PO-101',
         count(*) filter (where kind = 'order' and prefix = 'WO-' and next = 1001) = 2 and count(*) filter (where kind = 'po' and prefix = 'PO-' and next = 101) = 2,
         count(*) || ' counters'
    from public.counters where shop_id in (select id from _ids);

do $$ begin raise exception 'NEXAUTO_RESULTS %', (select json_agg(json_build_object('name', name, 'ok', ok, 'detail', detail) order by at) from _checks); end $$;
