create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
revoke create on schema public from public;

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  currency text not null default 'PHP' check (currency = 'PHP'),
  timezone text not null default 'Asia/Manila' check (timezone = 'Asia/Manila'),
  contact_email text check (char_length(contact_email) <= 254),
  contact_phone text check (char_length(contact_phone) <= 40),
  address text check (char_length(address) <= 500),
  receipt_header text not null default '' check (char_length(receipt_header) <= 500),
  receipt_footer text not null default 'Operational receipt. Not an official tax invoice.'
    check (char_length(receipt_footer) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.store_memberships (
  store_id uuid not null references public.stores(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  role text not null check (role in ('owner', 'cashier')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (store_id, user_id)
);
create index store_memberships_user_idx on public.store_memberships(user_id, store_id);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete restrict,
  actor uuid not null,
  action text not null check (char_length(btrim(action)) between 1 and 100),
  entity_type text not null check (char_length(btrim(entity_type)) between 1 and 100),
  entity_id uuid not null,
  before_data jsonb,
  after_data jsonb,
  reason text check (char_length(reason) <= 1000),
  posted_at timestamptz not null default now(),
  foreign key (store_id, actor) references public.store_memberships(store_id, user_id) on delete restrict
);
create index audit_logs_store_date_idx on public.audit_logs(store_id, posted_at desc, id);
create index audit_logs_actor_idx on public.audit_logs(actor);
create index audit_logs_entity_idx on public.audit_logs(store_id, entity_type, entity_id);

-- Private definer lookups avoid recursive membership RLS; roles come from current rows.
create function private.store_role(p_store_id uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select m.role from public.store_memberships as m
  where m.store_id = p_store_id and m.user_id = (select auth.uid()) and m.active
$$;

create function private.can_read_profile(p_user_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_user_id = (select auth.uid()) or exists (
    select 1 from public.store_memberships as actor
    join public.store_memberships as target on target.store_id = actor.store_id
    where actor.user_id = (select auth.uid()) and actor.active and actor.role = 'owner'
      and target.user_id = p_user_id
  )
$$;

create function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

create function private.reject_history_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = 'IMMUTABLE_HISTORY';
end;
$$;

create trigger stores_updated_at before update on public.stores
for each row execute function private.touch_updated_at();
create trigger profiles_updated_at before update on public.profiles
for each row execute function private.touch_updated_at();
create trigger memberships_updated_at before update on public.store_memberships
for each row execute function private.touch_updated_at();
create trigger audit_logs_append_only before update or delete on public.audit_logs
for each row execute function private.reject_history_change();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
for each statement execute function private.reject_history_change();

alter table public.stores enable row level security;
alter table public.profiles enable row level security;
alter table public.store_memberships enable row level security;
alter table public.audit_logs enable row level security;

revoke all on table public.stores, public.profiles, public.store_memberships, public.audit_logs
from public, anon, authenticated;
grant select on table public.stores, public.profiles, public.store_memberships, public.audit_logs
to authenticated;

create policy stores_member_read on public.stores
for select to authenticated using (private.store_role(id) is not null);
create policy profiles_scoped_read on public.profiles
for select to authenticated using (private.can_read_profile(id));
create policy memberships_scoped_read on public.store_memberships
for select to authenticated using (
  private.store_role(store_id) = 'owner'
  or (user_id = (select auth.uid()) and active and private.store_role(store_id) is not null)
);
create policy audit_owner_read on public.audit_logs
for select to authenticated using (private.store_role(store_id) = 'owner');

revoke all on function private.store_role(uuid), private.can_read_profile(uuid),
  private.touch_updated_at(), private.reject_history_change()
from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.store_role(uuid), private.can_read_profile(uuid) to authenticated;

-- New commands must opt in to API execution and table grants explicitly.
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema private revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from public, anon, authenticated;
