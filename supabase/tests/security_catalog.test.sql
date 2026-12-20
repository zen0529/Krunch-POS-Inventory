begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

select is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind in ('r','p') and not c.relrowsecurity),
  0::bigint, 'Every application table has RLS');
select is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind in ('r','p','v') and
    (has_table_privilege('anon',c.oid,'SELECT') or has_any_column_privilege('anon',c.oid,'SELECT'))),
  0::bigint, 'Anonymous users cannot read application relations');
select is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
  cross join (values ('anon'),('authenticated')) roles(name)
  where n.nspname='public' and c.relkind in ('r','p','v') and
    (has_table_privilege(roles.name,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
     or has_any_column_privilege(roles.name,c.oid,'INSERT,UPDATE,REFERENCES'))),
  0::bigint, 'Clients cannot bypass authoritative commands using relation or column write grants');
select is((select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='v' and not coalesce(c.reloptions @> array['security_invoker=true'],false)),
  0::bigint, 'Every exposed view uses invoker security');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','private') and has_function_privilege('anon',p.oid,'EXECUTE')),
  0::bigint, 'Anonymous users cannot execute application functions');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','private') and not coalesce(p.proconfig @> array['search_path=""'],false)),
  0::bigint, 'All application functions have an explicit empty search path');

select * from finish();
rollback;
