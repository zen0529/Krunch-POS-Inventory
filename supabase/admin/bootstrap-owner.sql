\set ON_ERROR_STOP on

-- Run explicitly as postgres against the intended database, never through the browser.
-- psql -v owner_user_id=<existing-auth-uuid> -v owner_display_name=<name> -f <this-file>
begin;
select set_config('krunch.owner_user_id', :'owner_user_id'::uuid::text, true);
select set_config('krunch.owner_display_name', :'owner_display_name', true);

do $$
declare
  v_owner uuid := current_setting('krunch.owner_user_id')::uuid;
  v_name text := btrim(current_setting('krunch.owner_display_name'));
  v_store uuid;
begin
  if current_user <> 'postgres' then
    raise exception 'BOOTSTRAP_REQUIRES_ADMIN';
  end if;
  if char_length(v_name) not between 1 and 120 then
    raise exception 'INVALID_DISPLAY_NAME';
  end if;
  if not exists (
    select 1 from auth.users where id = v_owner and email_confirmed_at is not null
      and deleted_at is null and (banned_until is null or banned_until <= now())
  ) then
    raise exception 'EXISTING_CONFIRMED_AUTH_USER_REQUIRED';
  end if;

  -- Serialize first-owner setup, including simultaneous admin invocations.
  lock table public.stores in exclusive mode;
  if exists (select 1 from public.stores) then
    raise exception 'STORE_ALREADY_INITIALIZED';
  end if;

  insert into public.profiles (id, display_name) values (v_owner, v_name);
  insert into public.stores (name) values ('Krunch') returning id into v_store;
  insert into public.store_memberships (store_id, user_id, role)
    values (v_store, v_owner, 'owner');
  insert into public.audit_logs (store_id, actor, action, entity_type, entity_id, after_data, reason)
    values (v_store, v_owner, 'owner_bootstrap', 'store', v_store,
      jsonb_build_object('owner_id', v_owner, 'name', 'Krunch'), 'Initial administrator setup');
end;
$$;
commit;
