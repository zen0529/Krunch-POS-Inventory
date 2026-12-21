alter table public.store_memberships drop constraint store_memberships_role_check;
alter table public.store_memberships add constraint store_memberships_role_check check(role in ('owner','cashier','kitchen'));

create or replace function private.require_member(p_store uuid) returns text
language plpgsql security definer set search_path='' as $$
declare result text;
begin
  select role into result from public.store_memberships where store_id=p_store and user_id=auth.uid() and active and role in ('owner','cashier') for share;
  if not found then raise exception using errcode='42501',message='STORE_ACCESS_REQUIRED'; end if;
  return result;
end $$;

create function private.configure_staff(
  p_store_id uuid, p_user_id uuid, p_display_name text, p_active boolean, p_reason text, p_role text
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
  if p_role is null or p_role not in ('cashier','kitchen') or p_user_id is null or p_active is null or p_display_name is null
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
  if v_before = jsonb_build_object('active', p_active, 'role', p_role) then return; end if;
  insert into public.store_memberships (store_id, user_id, role, active)
    values (p_store_id, p_user_id, p_role, p_active)
    on conflict (store_id, user_id) do update set active = excluded.active, role = excluded.role;
  insert into public.audit_logs (store_id, actor, action, entity_type, entity_id, before_data, after_data, reason)
    values (p_store_id, auth.uid(), 'configure_' || p_role, 'membership', p_user_id, v_before,
      jsonb_build_object('active', p_active, 'role', p_role), btrim(p_reason));
end;
$$;


create or replace function private.configure_cashier(p_store_id uuid,p_user_id uuid,p_display_name text,p_active boolean,p_reason text) returns void
language sql security invoker set search_path='' as $$
  select private.configure_staff(p_store_id,p_user_id,p_display_name,p_active,p_reason,'cashier');
$$;
create function public.configure_kitchen(p_store_id uuid,p_user_id uuid,p_display_name text,p_active boolean,p_reason text) returns void
language sql security invoker set search_path='' as $$
  select private.configure_staff(p_store_id,p_user_id,p_display_name,p_active,p_reason,'kitchen');
$$;
revoke all on function private.configure_staff(uuid,uuid,text,boolean,text,text),public.configure_kitchen(uuid,uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function private.configure_staff(uuid,uuid,text,boolean,text,text),public.configure_kitchen(uuid,uuid,text,boolean,text) to authenticated;

create or replace function public.pos_catalog(p_store_id uuid) returns table(
  variant_id uuid,product_id uuid,category_id uuid,product_name text,variant_name text,description text,image_path text,flavor text,portion_size text,price_minor bigint,recipe_id uuid,recipe_version bigint,availability bigint
) language sql stable security definer set search_path='' as $$
  select v.id,p.id,c.id,p.name,v.name,p.description,p.image_path,v.flavor,v.portion_size,v.price_minor,r.id,r.version,
    case when a.valid then coalesce(a.servings,0) else 0 end::bigint
  from public.product_variants v join public.products p on p.store_id=v.store_id and p.id=v.product_id
  join public.categories c on c.store_id=p.store_id and c.id=p.category_id
  left join public.recipes r on r.store_id=v.store_id and r.target_variant_id=v.id and r.status='active'
  left join lateral (
    select bool_and(i.active and i.base_unit=l.base_unit_snapshot and round(l.base_qty/r.yield_base_qty,6)>0 and (i.base_unit<>'pcs' or l.base_qty/r.yield_base_qty=trunc(l.base_qty/r.yield_base_qty))) as valid,
      min(floor(b.qty*r.yield_base_qty/l.base_qty)) as servings
    from public.recipe_items l join public.inventory_items i on i.store_id=l.store_id and i.id=l.input_item_id
    join public.inventory_balances b on b.store_id=i.store_id and b.item_id=i.id
    where l.store_id=r.store_id and l.recipe_id=r.id
  ) a on true
  where v.store_id=p_store_id and private.store_role(p_store_id) in ('owner','cashier') and v.active and p.active and c.active
$$;
revoke all on function public.pos_catalog(uuid) from public,anon,authenticated;
grant execute on function public.pos_catalog(uuid) to authenticated;

alter policy product_image_read on storage.objects using(bucket_id='product-images' and private.store_role(((storage.foldername(name))[1])::uuid) in ('owner','cashier'));
alter policy store_asset_read on storage.objects using(bucket_id='store-assets' and private.store_role(((storage.foldername(name))[1])::uuid) in ('owner','cashier'));

create table public.kitchen_tickets (
  order_id uuid primary key,
  store_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key(store_id,order_id) references public.orders(store_id,id)
);
create index kitchen_tickets_store on public.kitchen_tickets(store_id,created_at desc);
alter table public.kitchen_tickets enable row level security;
revoke all on public.kitchen_tickets from public,anon,authenticated;
grant select on public.kitchen_tickets to authenticated;
create policy kitchen_ticket_read on public.kitchen_tickets for select to authenticated
using(private.store_role(store_id) in ('owner','kitchen'));
create trigger kitchen_ticket_immutable before update or delete on public.kitchen_tickets
for each row execute function private.reject_history_change();
create trigger kitchen_ticket_no_truncate before truncate on public.kitchen_tickets
for each statement execute function private.reject_history_change();

create function private.create_kitchen_ticket() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.kitchen_tickets(order_id,store_id) values(new.id,new.store_id);
  return new;
end $$;
revoke all on function private.create_kitchen_ticket() from public,anon,authenticated;
create trigger order_kitchen_ticket after insert on public.orders
for each row execute function private.create_kitchen_ticket();

do $$ begin
  if not exists(select 1 from pg_publication where pubname='supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='kitchen_tickets') then
    alter publication supabase_realtime add table public.kitchen_tickets;
  end if;
end $$;

create function public.kitchen_orders(p_store_id uuid,p_date date,p_page integer default 0,p_page_size integer default 20) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if coalesce(private.store_role(p_store_id),'') not in ('owner','kitchen') then
    raise exception using errcode='42501',message='KITCHEN_ACCESS_REQUIRED';
  end if;
  if p_date is null or not isfinite(p_date) or p_page is null or p_page<0 or p_page_size is null or p_page_size not between 1 and 100 then
    raise exception using errcode='22023',message='INVALID_KITCHEN_FILTER';
  end if;
  with matching as materialized (
    select o.id,o.order_no,o.paid_at,o.order_type,o.notes,
      case when coalesce(r.refunded,0)=0 then 'paid' when r.refunded=o.total_minor then 'refunded' else 'partially_refunded' end as financial_status
    from public.orders o
    left join lateral(select sum(amount_minor) refunded from public.order_refunds where store_id=o.store_id and order_id=o.id) r on true
    where o.store_id=p_store_id and o.paid_at>=p_date::timestamp at time zone 'Asia/Manila'
      and o.paid_at<(p_date+1)::timestamp at time zone 'Asia/Manila'
  ), selected as (
    select * from matching order by paid_at desc,id desc limit p_page_size offset p_page::bigint*p_page_size
  )
  select jsonb_build_object('total',(select count(*) from matching),'rows',coalesce((
    select jsonb_agg(to_jsonb(s)||jsonb_build_object('items',(
      select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'product_name',i.product_name,'variant_name',i.variant_name,'flavor',i.flavor,'portion_size',i.portion_size,'quantity',i.quantity) order by i.id),'[]'::jsonb)
      from public.order_items i where i.store_id=p_store_id and i.order_id=s.id
    )) order by s.paid_at desc,s.id desc) from selected s),'[]'::jsonb)) into result;
  return result;
end $$;
revoke all on function public.kitchen_orders(uuid,date,integer,integer) from public,anon,authenticated;
grant execute on function public.kitchen_orders(uuid,date,integer,integer) to authenticated;
