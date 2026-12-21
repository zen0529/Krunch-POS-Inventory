import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { databaseContainer, localBackend } from './local-backend.ts';
localBackend();
const stem = `krunch_verify_${Date.now()}_${process.pid}`;
const source = `${stem}_source`,
  restored = `${stem}_restore`;
const foundation = `/tmp/${stem}_foundation.dump`,
  backup = `/tmp/${stem}_backup.dump`;
const owned: string[] = [];
function docker(args: string[], input?: string) {
  return execFileSync('docker', ['exec', '-i', databaseContainer, ...args], {
    input,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    timeout: 60_000,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}
function sql(database: string, input: string) {
  return docker(
    [
      'psql',
      '-U',
      'postgres',
      '-d',
      database,
      '-X',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    input,
  ).trim();
}
function create(database: string) {
  assert.match(database, /^krunch_verify_\d+_\d+_(source|restore)$/);
  docker(['createdb', '-U', 'postgres', database]);
  owned.push(database);
  sql(
    'postgres',
    `comment on database ${database} is 'Krunch disposable verification database';`,
  );
}
const literal = (value: string) => `'${value.replaceAll("'", "''")}'`;
const execute = promisify(execFile);
try {
  // Copy only Supabase infrastructure definitions, never current store/Auth/Storage data.
  docker([
    'pg_dump',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '--schema-only',
    '--schema=auth',
    '--schema=storage',
    '--schema=extensions',
    '-Fc',
    '-f',
    foundation,
  ]);
  // Managed-role defaults are not needed in scratch DBs; object grants remain intact.
  const list = docker(['pg_restore', '--list', foundation])
    .split('\n')
    .filter(
      (line) =>
        !/\sPOLICY\s/.test(line) && !/ DEFAULT ACL .*supabase_/.test(line),
    )
    .join('\n');
  create(source);
  docker(
    [
      'pg_restore',
      '-U',
      'postgres',
      '--exit-on-error',
      '--no-owner',
      '--dbname',
      source,
      '--use-list',
      '/dev/stdin',
      foundation,
    ],
    list,
  );
  const migrations = readdirSync('supabase/migrations')
    .filter((name) => name.endsWith('.sql'))
    .sort();
  for (const name of migrations)
    sql(source, readFileSync(`supabase/migrations/${name}`, 'utf8'));
  let assertions = 0;
  for (const name of readdirSync('supabase/tests')
    .filter((name) => name.endsWith('.test.sql'))
    .sort()) {
    const result = sql(source, readFileSync(`supabase/tests/${name}`, 'utf8'));
    assert.doesNotMatch(
      result,
      /^not ok /m,
      `${name} failed in fresh migration replay.`,
    );
    const plan = result.match(/^1\.\.(\d+)$/m);
    assert.ok(plan, `${name} did not finish its test plan.`);
    assertions += Number(plan[1]);
  }
  // Hosted-only helper permissions are tested inside a disposable transaction.
  const helperAccess = sql(
    source,
    `begin;
create function public.rls_auto_enable() returns event_trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare command record;
begin
  for command in select * from pg_event_trigger_ddl_commands() loop
    if command.schema_name = 'public' and command.object_type = 'table' then
      execute format('alter table %s enable row level security', command.object_identity);
    end if;
  end loop;
end;
$$;
create event trigger krunch_test_auto_rls on ddl_command_end
when tag in ('CREATE TABLE') execute function public.rls_auto_enable();
grant execute on function public.rls_auto_enable() to public, anon, authenticated;
${readFileSync('supabase/migrations/20261220152101_restrict_platform_rls_helper_execution.sql', 'utf8')}
create table public.krunch_rls_probe (id integer);
select json_build_array(
  has_function_privilege('anon','public.rls_auto_enable()','EXECUTE'),
  has_function_privilege('authenticated','public.rls_auto_enable()','EXECUTE'),
  has_function_privilege('postgres','public.rls_auto_enable()','EXECUTE'),
  (select evtenabled='O' from pg_event_trigger where evtname='krunch_test_auto_rls'),
  (select relrowsecurity from pg_class where oid='public.krunch_rls_probe'::regclass)
);
rollback;`,
  );
  const helperResult = helperAccess
    .split('\n')
    .find((line) => line.startsWith('['));
  assert.ok(helperResult, 'Hosted helper permission checks returned a result.');
  assert.deepEqual(
    JSON.parse(helperResult),
    [false, false, true, true, true],
    'Browser execution is denied while administrative automatic RLS still works.',
  );
  const users = [
    'f1000000-0000-0000-0000-000000000001',
    'f1000000-0000-0000-0000-000000000002',
  ];
  const stores = [
    'f2000000-0000-0000-0000-000000000001',
    'f2000000-0000-0000-0000-000000000002',
  ];
  sql(
    source,
    `insert into auth.users(id,email,email_confirmed_at) values('${users[0]}','replay-a@example.invalid',now()),('${users[1]}','replay-b@example.invalid',now());insert into public.profiles(id,display_name) values('${users[0]}','Replay A'),('${users[1]}','Replay B');insert into public.stores(id,name) values('${stores[0]}','Disposable replay A'),('${stores[1]}','Disposable replay B');insert into public.store_memberships(store_id,user_id,role) values('${stores[0]}','${users[0]}','owner'),('${stores[1]}','${users[1]}','owner');`,
  );
  const asOwner = (index: number, statement: string) =>
    `begin;set local statement_timeout='5s';set local role authenticated;select set_config('request.jwt.claims',${literal(JSON.stringify({ sub: users[index], role: 'authenticated' }))},true);select pg_sleep(0.05);${statement};commit;`;
  for (const kind of [
    'inventory_items',
    'suppliers',
    'categories',
    'expense_categories',
  ] as const) {
    const id = crypto.randomUUID();
    const results = await Promise.allSettled(
      stores.map(async (store, index) => {
        const name = `Cross-store ${index ? 'B' : 'A'}`;
        const value = literal(
          JSON.stringify(
            kind === 'inventory_items'
              ? {
                  name,
                  sku: 'RACE',
                  type: 'raw',
                  baseUnit: 'g',
                  reorderPoint: '0',
                  active: true,
                  conversions: [],
                }
              : kind === 'suppliers'
                ? {
                    name,
                    contact: '',
                    phone: '',
                    email: '',
                    address: '',
                    notes: '',
                    active: true,
                  }
                : kind === 'expense_categories'
                  ? { name, classification: 'operating', active: true }
                  : { name, active: true, sortOrder: 0 },
          ),
        );
        const statement =
          kind === 'inventory_items'
            ? `select public.save_inventory_item('${store}','${id}',${value})`
            : kind === 'suppliers'
              ? `select public.save_supplier('${store}','${id}',${value})`
              : `select public.${kind === 'categories' ? 'save_category' : 'save_expense_category'}('${store}','${crypto.randomUUID()}','${id}',0,${value})`;
        return execute(
          'docker',
          [
            'exec',
            '-i',
            databaseContainer,
            'psql',
            '-U',
            'postgres',
            '-d',
            source,
            '-X',
            '-At',
            '-v',
            'ON_ERROR_STOP=1',
            '-c',
            asOwner(index, statement),
          ],
          { encoding: 'utf8', timeout: 15_000, maxBuffer: 1024 * 1024 },
        );
      }),
    );
    for (const result of results)
      if (result.status === 'rejected')
        assert.match(
          String(
            (result.reason as { stderr?: string }).stderr ?? result.reason,
          ),
          /ITEM_NOT_FOUND|SUPPLIER_NOT_FOUND|CATEGORY_NOT_FOUND|EXPENSE_CATEGORY_NOT_FOUND/,
          'The losing request must fail due to store isolation.',
        );
    assert.equal(
      results.filter((result) => result.status === 'fulfilled').length,
      1,
      `${kind}: cross-store UUID collision must have exactly one winner.`,
    );
    const winner = results.findIndex((result) => result.status === 'fulfilled');
    const record = JSON.parse(
      sql(
        source,
        `select json_build_object('store',store_id,'name',name) from public.${kind} where id='${id}';`,
      ),
    ) as { store: string; name: string };
    assert.equal(record.store, stores[winner]);
    assert.equal(record.name, `Cross-store ${winner ? 'B' : 'A'}`);
    assert.equal(
      Number(
        sql(
          source,
          `select count(*) from public.audit_logs where entity_id='${id}';`,
        ),
      ),
      kind === 'expense_categories' ? 2 : 1,
      'The rejected transaction leaves no audit or mutation.',
    );
  }
  const item = 'f4000000-0000-0000-0000-000000000001';
  sql(
    source,
    asOwner(
      0,
      `select public.save_inventory_item('${stores[0]}','${item}','{"name":"Restore fixture","sku":"RESTORE","type":"raw","baseUnit":"g","reorderPoint":"0","active":true,"conversions":[]}');select public.post_stock('${stores[0]}','${crypto.randomUUID()}','{"itemId":"${item}","kind":"opening","quantity":"10","value":"20","reason":"Disposable backup restore fixture"}')`,
    ),
  );
  const auditCount = sql(source, 'select count(*) from public.audit_logs;');
  docker(['pg_dump', '-U', 'postgres', '-d', source, '-Fc', '-f', backup]);
  create(restored);
  docker([
    'pg_restore',
    '-U',
    'postgres',
    '--exit-on-error',
    '--no-owner',
    '--dbname',
    restored,
    backup,
  ]);
  assert.equal(
    sql(
      restored,
      `select qty::text||'|'||inventory_value::text from public.inventory_balances where item_id='${item}';`,
    ),
    '10.000000|20.00000000',
  );
  assert.equal(
    sql(restored, 'select count(*) from public.audit_logs;'),
    auditCount,
    'Restore preserves audit history.',
  );
  const access = sql(
    restored,
    asOwner(
      0,
      `select 'own:'||count(*) from public.inventory_items where id='${item}';select 'foreign:'||count(*) from public.stores where id='${stores[1]}'`,
    ),
  );
  assert.match(access, /own:1/);
  assert.match(access, /foreign:0/, 'Restored RLS preserves store isolation.');
  assert.equal(
    sql(
      restored,
      "select has_function_privilege('anon','public.post_stock(uuid,uuid,jsonb)','EXECUTE');",
    ),
    'f',
    'Restore preserves financial function grants.',
  );
  assert.equal(
    sql(
      restored,
      `select count(*) from public.inventory_balances b full join (select store_id,item_id,sum(signed_qty) qty,sum(signed_value) value from public.inventory_movements group by store_id,item_id) m using(store_id,item_id) where coalesce(b.qty,0)<>coalesce(m.qty,0) or coalesce(b.inventory_value,0)<>coalesce(m.value,0);`,
    ),
    '0',
    'Restored balances reconcile with the ledger.',
  );
  console.log(
    `Isolated replay passed: ${migrations.length} migrations, ${assertions} DB assertions, five hosted helper checks, four cross-store UUID races, backup/restore and ledger reconciliation. Existing local data was preserved.`,
  );
} finally {
  for (const database of owned.reverse())
    docker(['dropdb', '-U', 'postgres', database]);
  docker(['rm', '-f', '--', foundation, backup]);
}
