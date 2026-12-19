create function private.configure_cashier(
  p_store_id uuid, p_user_id uuid, p_display_name text, p_active boolean, p_reason text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_before jsonb;
begin
  if private.store_role(p_store_id) is distinct from 'owner' then
    raise exception 'OWNER_REQUIRED';
  end if;
  -- Serialize team changes and recheck membership after the store lock.
  perform 1 from public.stores where id = p_store_id for update;
  if private.store_role(p_store_id) is distinct from 'owner' then
    raise exception 'OWNER_REQUIRED';
  end if;
  if p_user_id is null or p_active is null or p_display_name is null
    or char_length(btrim(p_display_name)) not between 1 and 120
    or p_reason is null or char_length(btrim(p_reason)) not between 1 and 1000 then
    raise exception 'INVALID_MEMBERSHIP_INPUT';
  end if;
  if exists (select 1 from public.store_memberships where store_id = p_store_id and user_id = p_user_id and role = 'owner') then
    raise exception 'OWNER_MEMBERSHIP_PROTECTED';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id and email_confirmed_at is not null
    and deleted_at is null and (banned_until is null or banned_until <= now())) then
    raise exception 'EXISTING_CONFIRMED_AUTH_USER_REQUIRED';
  end if;
  select jsonb_build_object('active', m.active, 'role', m.role) into v_before
    from public.store_memberships m where m.store_id = p_store_id and m.user_id = p_user_id;
  -- Names are global profiles; configuring a membership never renames another store's user.
  insert into public.profiles (id, display_name) values (p_user_id, btrim(p_display_name)) on conflict (id) do nothing;
  if v_before = jsonb_build_object('active', p_active, 'role', 'cashier') then return; end if;
  insert into public.store_memberships (store_id, user_id, role, active)
    values (p_store_id, p_user_id, 'cashier', p_active)
    on conflict (store_id, user_id) do update set active = excluded.active;
  insert into public.audit_logs (store_id, actor, action, entity_type, entity_id, before_data, after_data, reason)
    values (p_store_id, auth.uid(), 'configure_cashier', 'membership', p_user_id, v_before,
      jsonb_build_object('active', p_active, 'role', 'cashier'), btrim(p_reason));
end;
$$;

create function public.configure_cashier(
  p_store_id uuid, p_user_id uuid, p_display_name text, p_active boolean, p_reason text
) returns void language sql security invoker set search_path = '' as $$
  select private.configure_cashier(p_store_id, p_user_id, p_display_name, p_active, p_reason);
$$;
revoke all on function private.configure_cashier(uuid, uuid, text, boolean, text),
  public.configure_cashier(uuid, uuid, text, boolean, text) from public, anon, authenticated;
grant execute on function private.configure_cashier(uuid, uuid, text, boolean, text),
  public.configure_cashier(uuid, uuid, text, boolean, text) to authenticated;
