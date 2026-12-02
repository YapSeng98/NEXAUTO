// Runs NEXAUTO's database steps against a Supabase project through the
// Management API. The access token comes from SUPABASE_ACCESS_TOKEN or
// ~/.supabase/workshop-token, and is never printed.
//
//   node supabase/run.js info        which project this is
//   node supabase/run.js inventory   what is in it already
//   node supabase/run.js dryrun      the whole migration plus the isolation suite, then thrown away
//   node supabase/run.js apply       the migration, file by file, each all or nothing
//   node supabase/run.js verify      tables, security rules and row counts as they now stand
//   node supabase/run.js isolation   the isolation suite against the live schema, then thrown away
const fs = require('fs'), path = require('path'), os = require('os');
const REF = process.env.SUPABASE_PROJECT_REF || 'husxhiselngcqjyaxdzm';
const DIR = __dirname, MIG = path.join(DIR, 'migrations');
// Deliberately not the Supabase CLI's own saved login: on this Mac that belongs to
// another account, and a token for the wrong account must never be used by accident.
function token(){
  if(process.env.SUPABASE_ACCESS_TOKEN) return process.env.SUPABASE_ACCESS_TOKEN.trim();
  const f = path.join(os.homedir(), '.supabase', 'workshop-token');
  if(fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim();
  throw new Error('No access token for the Workshop project: put one in ~/.supabase/workshop-token or SUPABASE_ACCESS_TOKEN');
}
async function api(method, url, body){
  const res = await fetch('https://api.supabase.com/v1' + url, {method,
    headers:{Authorization:'Bearer ' + token(), 'Content-Type':'application/json'},
    body: body ? JSON.stringify(body) : undefined});
  const text = await res.text(); let json = null; try { json = JSON.parse(text); } catch(e){}
  return {ok:res.ok, status:res.status, json, text};
}
const query = sql => api('POST', '/projects/' + REF + '/database/query', {query:sql});
const files = () => fs.readdirSync(MIG).filter(f => f.endsWith('.sql')).sort();
const body = f => fs.readFileSync(path.join(MIG, f), 'utf8').replace(/^begin;\s*$/m, '').replace(/^commit;\s*$/m, '');
// The suite never commits: it ends by raising an error that carries its results.
const RESULTS = "\ndo $$ begin raise exception 'NEXAUTO_RESULTS %', (select json_agg(json_build_object('name', name, 'ok', ok, 'detail', detail) order by at) from _checks); end $$;\n";
function report(r){
  const m = (r.json && (r.json.message || r.json.error)) || r.text;
  const i = m.indexOf('NEXAUTO_RESULTS ');
  if(i < 0){ console.log('FAILED before the checks finished:\n' + m); process.exitCode = 1; return; }
  const raw = m.slice(i + 16), end = raw.lastIndexOf(']');
  const rows = JSON.parse(raw.slice(0, end + 1));
  let pass = 0;
  rows.forEach(x => { console.log((x.ok ? '  ✓ ' : '  ✗ ') + x.name + (x.ok ? '' : '   [' + x.detail + ']')); if(x.ok) pass++; });
  console.log(`\n${pass} of ${rows.length} checks passed; everything the suite created was thrown away.`);
  if(pass !== rows.length) process.exitCode = 1;
}
(async () => {
  const step = process.argv[2];
  if(step === 'info'){
    const r = await api('GET', '/projects/' + REF);
    if(!r.ok){ console.log('HTTP', r.status, r.text.slice(0, 300)); process.exitCode = 1; return; }
    const p = r.json; console.log(JSON.stringify({name:p.name, region:p.region, status:p.status, postgres:p.database && p.database.version, created:p.created_at}, null, 1));
  } else if(step === 'inventory'){
    const r = await query(`select json_build_object(
      'public_tables', (select coalesce(json_agg(table_name order by table_name), '[]') from information_schema.tables where table_schema = 'public'),
      'public_functions', (select coalesce(json_agg(p.proname order by p.proname), '[]') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'),
      'private_schema', exists (select 1 from pg_namespace where nspname = 'private'),
      'auth_users', (select count(*) from auth.users),
      'auth_user_triggers', (select coalesce(json_agg(tgname), '[]') from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal),
      'buckets', (select coalesce(json_agg(id), '[]') from storage.buckets),
      'storage_policies', (select coalesce(json_agg(policyname), '[]') from pg_policies where schemaname = 'storage'),
      'postgres', current_setting('server_version'), 'role', current_user) as inventory`);
    console.log(r.ok ? JSON.stringify(r.json[0].inventory, null, 1) : 'HTTP ' + r.status + ' ' + r.text.slice(0, 400));
  } else if(step === 'dryrun'){
    const sql = 'begin;\n' + files().map(body).join('\n') + '\n' + fs.readFileSync(path.join(DIR, 'tests', 'isolation.sql'), 'utf8') + RESULTS;
    report(await query(sql));
  } else if(step === 'apply'){
    for(const f of files()){
      const r = await query(fs.readFileSync(path.join(MIG, f), 'utf8'));
      console.log((r.ok ? 'applied  ' : 'FAILED   ') + f + (r.ok ? '' : '\n' + r.text.slice(0, 600)));
      if(!r.ok){ process.exitCode = 1; return; }
    }
  } else if(step === 'verify'){
    const r = await query(`select json_build_object(
      'tables', (select count(*) from pg_tables where schemaname = 'public'),
      'tables_without_rls', (select coalesce(json_agg(tablename), '[]') from pg_tables where schemaname = 'public' and not rowsecurity),
      'policies_public', (select count(*) from pg_policies where schemaname = 'public'),
      'policies_storage', (select count(*) from pg_policies where schemaname = 'storage' and policyname like 'shop_files%'),
      'company_bound_references', (select count(*) from pg_constraint c join pg_namespace n on n.oid = c.connamespace where n.nspname = 'public' and c.contype = 'f' and array_length(c.conkey, 1) = 2),
      'platform_defaults', (select coalesce(json_agg(key order by key), '[]') from public.platform_defaults),
      'rows_in_company_tables', (select sum(n) from (
          select count(*) n from public.shops union all select count(*) from public.profiles union all select count(*) from public.customers
          union all select count(*) from public.orders union all select count(*) from public.parts union all select count(*) from public.payments) x),
      'bucket', (select coalesce(json_agg(json_build_object('id', id, 'public', public)), '[]') from storage.buckets where id = 'shop-files')) as verify`);
    console.log(r.ok ? JSON.stringify(r.json[0].verify, null, 1) : 'HTTP ' + r.status + ' ' + r.text.slice(0, 400));
  } else if(step === 'isolation'){
    report(await query('begin;\n' + fs.readFileSync(path.join(DIR, 'tests', 'isolation.sql'), 'utf8') + RESULTS));
  } else {
    console.log('steps: info, inventory, dryrun, apply, verify, isolation');
  }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
