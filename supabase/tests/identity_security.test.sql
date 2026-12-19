begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- All fixtures are rolled back; never run this suite against a production project.
insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-0000-0000-000000000001', 'owner-a@example.invalid', now()),
  ('10000000-0000-0000-0000-000000000002', 'cashier-a@example.invalid', now()),
  ('10000000-0000-0000-0000-000000000003', 'owner-b@example.invalid', now()),
  ('10000000-0000-0000-0000-000000000004', 'outsider@example.invalid', now());

insert into public.profiles (id, display_name) values
  ('10000000-0000-0000-0000-000000000001', 'Owner A'),
  ('10000000-0000-0000-0000-000000000002', 'Cashier A'),
  ('10000000-0000-0000-0000-000000000003', 'Owner B'),
  ('10000000-0000-0000-0000-000000000004', 'Outsider');

insert into public.stores (id, name) values
  ('20000000-0000-0000-0000-000000000001', 'Test A'),
  ('20000000-0000-0000-0000-000000000002', 'Test B');

insert into public.store_memberships (store_id, user_id, role) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'owner'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'cashier'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003', 'owner');

insert into public.audit_logs (store_id, actor, action, entity_type, entity_id, reason) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'test_fixture', 'store', '20000000-0000-0000-0000-000000000001', 'Test only'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003',
   'test_fixture', 'store', '20000000-0000-0000-0000-000000000002', 'Test only');

select ok(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.stores'::regclass, 'public.profiles'::regclass,
     'public.store_memberships'::regclass, 'public.audit_logs'::regclass)),
  'RLS is enabled on every foundation table'
);
select ok(not has_table_privilege('anon', 'public.stores', 'SELECT'), 'anon cannot read business data');
select ok(not has_table_privilege('authenticated', 'public.stores', 'INSERT'), 'clients cannot bootstrap stores');
select ok(not has_table_privilege('authenticated', 'public.store_memberships', 'UPDATE'), 'clients cannot promote themselves');
select ok(not has_table_privilege('authenticated', 'public.audit_logs', 'INSERT'), 'clients cannot fabricate audit');
select ok(not has_table_privilege('authenticated', 'public.audit_logs', 'DELETE'), 'clients cannot delete audit');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*) from public.stores), 1::bigint, 'owner sees own store only');
select is((select count(*) from public.store_memberships), 2::bigint, 'owner sees only own store team');
select is((select count(*) from public.profiles), 2::bigint, 'owner sees own store profiles only');
select is((select count(*) from public.audit_logs), 1::bigint, 'owner sees own store audit only');
select is(private.store_role('20000000-0000-0000-0000-000000000002'), null::text, 'cross-store role lookup grants nothing');
select throws_ok(
  $$update public.store_memberships set role = 'owner'$$,
  '42501', 'permission denied for table store_memberships', 'direct membership write is denied'
);

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated","user_metadata":{"role":"owner"}}', true);
select is(private.store_role('20000000-0000-0000-0000-000000000001'), 'cashier', 'editable JWT metadata cannot elevate role');
select is((select count(*) from public.stores), 1::bigint, 'cashier sees own store');
select is((select count(*) from public.store_memberships), 1::bigint, 'cashier sees own membership only');
select is((select count(*) from public.profiles), 1::bigint, 'cashier sees own profile only');
select is((select count(*) from public.audit_logs), 0::bigint, 'cashier cannot read audit payloads');
select throws_ok(
  $$insert into public.store_memberships (store_id, user_id, role)
    values ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'owner')$$,
  '42501', 'permission denied for table store_memberships', 'cashier cannot assign cross-store membership'
);

reset role;
update public.store_memberships set active = false
where user_id = '10000000-0000-0000-0000-000000000002';
set local role authenticated;
select is(private.store_role('20000000-0000-0000-0000-000000000001'), null::text, 'deactivation overrides existing JWT immediately');
select is((select count(*) from public.stores), 0::bigint, 'deactivated member sees no store');
select is((select count(*) from public.store_memberships), 0::bigint, 'deactivated member sees no memberships');

select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is((select count(*) from public.stores), 0::bigint, 'authenticated outsider has no store access');
select is((select count(*) from public.store_memberships), 0::bigint, 'outsider has no team access');

select set_config('request.jwt.claims', '{}', true);
select is(private.store_role('20000000-0000-0000-0000-000000000001'), null::text, 'missing auth identity grants no role');
reset role;

select throws_ok(
  $$update public.audit_logs set reason = 'rewritten'$$,
  'P0001', 'IMMUTABLE_HISTORY', 'even privileged accidental audit update is rejected'
);
select throws_ok(
  $$delete from public.audit_logs$$,
  'P0001', 'IMMUTABLE_HISTORY', 'audit rows are append only'
);
select throws_ok(
  $$insert into public.stores (name, currency) values ('Bad currency', 'USD')$$,
  '23514', null, 'only PHP is supported'
);
select throws_ok(
  $$insert into public.store_memberships (store_id, user_id, role)
    values ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004', 'admin')$$,
  '23514', null, 'unknown membership role is rejected'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select lives_ok(
  $$select public.configure_cashier('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'Cashier A', true, 'Reactivate team member')$$,
  'owner can activate confirmed existing Auth user'
);
select throws_ok(
  $$select public.configure_cashier('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Cashier A', true, 'Cross store')$$,
  'P0001', 'OWNER_REQUIRED', 'cross-store membership command is denied'
);
select throws_ok(
  $$select public.configure_cashier('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Owner A', false, 'Remove owner')$$,
  'P0001', 'OWNER_MEMBERSHIP_PROTECTED', 'cashier administration cannot remove the last owner'
);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$select public.configure_cashier('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000004', 'Outsider', true, 'Promote')$$,
  'P0001', 'OWNER_REQUIRED', 'cashier cannot administer users'
);
reset role;

select * from finish();
rollback;
