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
  ('a0000000-0000-4000-8000-000000000022', (select id from _ids where k = 'A'), 'a0000000-0000-4000-8000-000000000011', 'SGP 3 A', 'Honda Civic'),   -- no job
  ('b0000000-0000-4000-8000-000000000002', (select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000001', 'SGP 1 A', 'Mazda 3'),
  ('b0000000-0000-4000-8000-000000000012', (select id from _ids where k = 'B'), 'b0000000-0000-4000-8000-000000000001', 'SGP 9 B', 'Mazda CX-5');   -- no job, so only the company rule can stop it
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
    values ((select id from _ids where k = 'A'), 2000, 'WO-2000', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000012', 1);
  insert into _checks (name, ok, detail) values ('Even the server cannot give a job another company''s car', false, 'it was saved');
exception when foreign_key_violation then
  insert into _checks (name, ok, detail) values ('Even the server cannot give a job another company''s car', true, sqlerrm);
end $$;
do $$ begin
  insert into public.orders (shop_id, number, code, customer_id, vehicle_id, mileage)
    values ((select id from _ids where k = 'A'), 2001, 'WO-2001', 'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000022', 1);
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
