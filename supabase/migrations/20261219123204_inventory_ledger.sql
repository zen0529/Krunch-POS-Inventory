create table public.inventory_items (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  sku text not null check (length(btrim(sku)) between 1 and 60),
  type text not null check (type in ('raw','prepared','packaging')),
  base_unit text not null check (base_unit in ('g','mL','pcs')),
  reorder_point numeric(20,6) not null default 0 check (reorder_point >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(store_id,id), unique(store_id,sku),
  check (base_unit <> 'pcs' or reorder_point = trunc(reorder_point))
);
create table public.item_unit_conversions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  item_id uuid not null,
  label text not null check (length(btrim(label)) between 1 and 40),
  factor_to_base_unit numeric(20,6) not null check (factor_to_base_unit > 0),
  foreign key(store_id,item_id) references public.inventory_items(store_id,id),
  unique(store_id,item_id,label)
);
create table public.inventory_balances (
  store_id uuid not null,
  item_id uuid not null,
  qty numeric(20,6) not null default 0 check(qty >= 0),
  inventory_value numeric(24,8) not null default 0 check(inventory_value >= 0),
  last_known_unit_cost numeric(24,8) not null default 0 check(last_known_unit_cost >= 0),
  version bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key(store_id,item_id),
  foreign key(store_id,item_id) references public.inventory_items(store_id,id),
  check(qty <> 0 or inventory_value = 0)
);
create table public.operation_requests (
  store_id uuid not null references public.stores(id),
  operation text not null,
  idempotency_key uuid not null,
  payload jsonb not null,
  result jsonb,
  actor uuid not null,
  created_at timestamptz not null default now(),
  primary key(store_id,operation,idempotency_key),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id)
);
create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  item_id uuid not null,
  signed_qty numeric(20,6) not null check(signed_qty <> 0),
  signed_value numeric(24,8) not null,
  unit_cost_snapshot numeric(24,8) not null check(unit_cost_snapshot >= 0),
  movement_type text not null check(movement_type in ('opening','purchase_receipt','purchase_return','production_input','production_output','sale_issue','authorized_return','wastage','adjustment_in','adjustment_out','reversal')),
  reference_type text not null,
  reference_id uuid not null,
  actor uuid not null,
  posted_at timestamptz not null default now(),
  reversal_of uuid references public.inventory_movements(id),
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  foreign key(store_id,item_id) references public.inventory_items(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id),
  check((signed_qty > 0 and signed_value >= 0) or (signed_qty < 0 and signed_value <= 0))
);
create index inventory_movements_item_date on public.inventory_movements(store_id,item_id,posted_at desc,id);
create index inventory_movements_store_date on public.inventory_movements(store_id,posted_at desc,id);
create index inventory_movements_actor on public.inventory_movements(store_id,actor);
create index inventory_movements_reversal on public.inventory_movements(reversal_of);
create table public.stock_counts (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  document_no bigint generated always as identity,
  status text not null default 'draft' check(status in ('draft','posted')),
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  actor uuid not null,
  counted_at timestamptz not null default now(),
  posted_at timestamptz,
  unique(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id)
);
create index stock_counts_store_date on public.stock_counts(store_id,counted_at desc);
create index stock_counts_actor on public.stock_counts(store_id,actor);
create table public.stock_count_items (
  store_id uuid not null,
  count_id uuid not null,
  item_id uuid not null,
  expected_qty numeric(20,6) not null,
  expected_balance_version bigint not null,
  counted_qty numeric(20,6),
  difference_qty numeric(20,6),
  primary key(store_id,count_id,item_id),
  foreign key(store_id,count_id) references public.stock_counts(store_id,id),
  foreign key(store_id,item_id) references public.inventory_items(store_id,id)
);
create index stock_count_items_item on public.stock_count_items(store_id,item_id);
create trigger inventory_items_updated before update on public.inventory_items for each row execute function private.touch_updated_at();
create trigger inventory_movements_immutable before update or delete on public.inventory_movements for each row execute function private.reject_history_change();
create trigger inventory_movements_no_truncate before truncate on public.inventory_movements for each statement execute function private.reject_history_change();

-- Commands lock membership before entities; entities and balances always lock by item ID.
create function private.require_owner(p_store uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.store_memberships where store_id=p_store and user_id=auth.uid() and role='owner' and active for share;
  if not found then raise exception using errcode='42501',message='OWNER_REQUIRED'; end if;
end $$;
create function private.quantity(p_text text) returns numeric
language plpgsql immutable set search_path = '' as $$
begin
  if p_text is null or p_text !~ '^[0-9]{1,12}(\.[0-9]{1,6})?$' then
    raise exception using errcode='22023',message='INVALID_QUANTITY';
  end if;
  return p_text::numeric;
end $$;
create function private.money(p_text text) returns numeric
language plpgsql immutable set search_path = '' as $$
begin
  if p_text is null or p_text !~ '^[0-9]{1,12}(\.[0-9]{1,2})?$' then
    raise exception using errcode='22023',message='INVALID_VALUE';
  end if;
  return p_text::numeric;
end $$;
create function private.claim_request(p_store uuid,p_operation text,p_key uuid,p_payload jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r public.operation_requests;
begin
  if p_key is null or p_payload is null then raise exception using errcode='22023',message='INVALID_REQUEST'; end if;
  insert into public.operation_requests(store_id,operation,idempotency_key,payload,actor)
    values(p_store,p_operation,p_key,p_payload,auth.uid()) on conflict do nothing;
  select * into strict r from public.operation_requests where store_id=p_store and operation=p_operation and idempotency_key=p_key for update;
  if r.payload <> p_payload or r.actor <> auth.uid() then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
  return r.result;
end $$;
create function private.finish_request(p_store uuid,p_operation text,p_key uuid,p_result jsonb,p_entity text,p_entity_id uuid,p_reason text) returns jsonb
language plpgsql set search_path = '' as $$
begin
  update public.operation_requests set result=p_result where store_id=p_store and operation=p_operation and idempotency_key=p_key;
  insert into public.audit_logs(store_id,actor,action,entity_type,entity_id,after_data,reason)
    values(p_store,auth.uid(),p_operation,p_entity,p_entity_id,p_result,p_reason);
  return p_result;
end $$;

create function public.save_inventory_item(p_store_id uuid,p_item_id uuid,p_input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare old public.inventory_items; c jsonb; factor numeric; label text; base text := p_input->>'baseUnit';
begin
  perform private.require_owner(p_store_id);
  if p_item_id is null or jsonb_typeof(p_input) <> 'object' or jsonb_typeof(p_input->'conversions') is distinct from 'array'
    or jsonb_array_length(p_input->'conversions') > 30 then raise exception using errcode='22023',message='INVALID_ITEM'; end if;
  -- Serialize creates as well as edits, before a balance row exists.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text || p_item_id::text,0));
  select * into old from public.inventory_items where store_id=p_store_id and id=p_item_id for update;
  if found then
    if old.base_unit <> base and exists(select 1 from public.inventory_movements where store_id=p_store_id and item_id=p_item_id) then raise exception 'BASE_UNIT_LOCKED'; end if;
    if (p_input->>'active')::boolean = false and exists(select 1 from public.inventory_balances where store_id=p_store_id and item_id=p_item_id and qty<>0) then raise exception 'STOCK_REMAINS'; end if;
  end if;
  insert into public.inventory_items(id,store_id,name,sku,type,base_unit,reorder_point,active)
    values(p_item_id,p_store_id,btrim(p_input->>'name'),upper(btrim(p_input->>'sku')),p_input->>'type',base,private.quantity(p_input->>'reorderPoint'),(p_input->>'active')::boolean)
    on conflict(id) do update set name=excluded.name,sku=excluded.sku,type=excluded.type,base_unit=excluded.base_unit,reorder_point=excluded.reorder_point,active=excluded.active
      where inventory_items.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='ITEM_NOT_FOUND'; end if;
  insert into public.inventory_balances(store_id,item_id) values(p_store_id,p_item_id) on conflict do nothing;
  delete from public.item_unit_conversions where store_id=p_store_id and item_id=p_item_id;
  for c in select value from jsonb_array_elements(p_input->'conversions') loop
    label := lower(btrim(c->>'label')); factor := private.quantity(c->>'factor');
    if label is null or label in ('g','ml','pcs') or factor <= 0
      or (label='kg' and (base<>'g' or factor<>1000)) or (label='l' and (base<>'mL' or factor<>1000))
      or (base='pcs' and factor<>trunc(factor)) then raise exception using errcode='22023',message='INVALID_CONVERSION'; end if;
    insert into public.item_unit_conversions(store_id,item_id,label,factor_to_base_unit) values(p_store_id,p_item_id,label,factor);
  end loop;
  insert into public.audit_logs(store_id,actor,action,entity_type,entity_id,before_data,after_data)
    values(p_store_id,auth.uid(),'save_inventory_item','inventory_item',p_item_id,to_jsonb(old),p_input);
  return p_item_id;
end $$;

-- Internal ledger primitive: caller owns authorization, request, reference and aggregate validation.
create function private.move_stock(p_store uuid,p_item uuid,p_qty numeric,p_value numeric,p_type text,p_ref_type text,p_ref uuid,p_reason text) returns uuid
language plpgsql set search_path = '' as $$
declare i public.inventory_items; b public.inventory_balances; v numeric(24,8); movement uuid;
begin
  select * into i from public.inventory_items where store_id=p_store and id=p_item for update;
  if not found or not i.active then raise exception using errcode='22023',message='ITEM_NOT_ACTIVE'; end if;
  if p_qty is null or p_qty=0 or p_qty<>round(p_qty,6) or (i.base_unit='pcs' and p_qty<>trunc(p_qty)) then raise exception using errcode='22023',message='INVALID_QUANTITY'; end if;
  select * into strict b from public.inventory_balances where store_id=p_store and item_id=p_item for update;
  if b.qty+p_qty<0 then raise exception 'INSUFFICIENT_STOCK'; end if;
  if p_qty>0 then
    if p_value is null or p_value<0 or p_value='NaN'::numeric then raise exception using errcode='22023',message='INVALID_VALUE'; end if;
    v := round(p_value,8);
  else
    v := case when b.qty+p_qty=0 then -b.inventory_value else round(p_qty*b.inventory_value/b.qty,8) end;
  end if;
  insert into public.inventory_movements(store_id,item_id,signed_qty,signed_value,unit_cost_snapshot,movement_type,reference_type,reference_id,actor,reason)
    values(p_store,p_item,p_qty,v,abs(v/p_qty),p_type,p_ref_type,p_ref,auth.uid(),p_reason) returning id into movement;
  update public.inventory_balances set qty=b.qty+p_qty,inventory_value=b.inventory_value+v,
    last_known_unit_cost=case when b.qty+p_qty>0 then (b.inventory_value+v)/(b.qty+p_qty) else b.last_known_unit_cost end,
    version=b.version+1,updated_at=clock_timestamp() where store_id=p_store and item_id=p_item;
  return movement;
end $$;
create function public.post_stock(p_store_id uuid,p_key uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; q numeric; v numeric; item uuid; movement uuid; kind text:=p_input->>'kind'; reason text:=btrim(p_input->>'reason');
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_stock',p_key,p_input);
  if r is not null then return r; end if;
  if kind is null or kind not in ('opening','adjustment_in','adjustment_out','wastage') or reason is null or length(reason) not between 1 and 1000 then raise exception using errcode='22023',message='INVALID_STOCK_COMMAND'; end if;
  q:=private.quantity(p_input->>'quantity'); item:=(p_input->>'itemId')::uuid;
  perform 1 from public.inventory_items where store_id=p_store_id and id=item for update;
  if kind='opening' and exists(select 1 from public.inventory_movements where store_id=p_store_id and item_id=item) then raise exception 'OPENING_ALREADY_POSTED'; end if;
  if kind in ('opening','adjustment_in') then
    v:=private.money(p_input->>'value');
    if v=0 and (p_input->>'zeroAcknowledged')::boolean is distinct from true then raise exception using errcode='22023',message='ZERO_VALUE_ACK_REQUIRED'; end if;
  else q:=-q;
  end if;
  movement:=private.move_stock(p_store_id,item,q,v,kind,'stock_command',p_key,reason);
  return private.finish_request(p_store_id,'post_stock',p_key,jsonb_build_object('id',movement),'inventory_movement',movement,reason);
end $$;

create function public.start_stock_count(p_store_id uuid,p_count_id uuid,p_item_ids uuid[],p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r jsonb; item uuid;
begin
  perform private.require_owner(p_store_id);
  if p_count_id is null or cardinality(p_item_ids) is null or cardinality(p_item_ids) not between 1 and 200 or length(btrim(p_reason)) not between 1 and 1000 or p_reason is null then raise exception using errcode='22023',message='INVALID_COUNT'; end if;
  r:=private.claim_request(p_store_id,'start_stock_count',p_count_id,jsonb_build_object('items',p_item_ids,'reason',p_reason));
  if r is not null then return p_count_id; end if;
  insert into public.stock_counts(id,store_id,reason,actor) values(p_count_id,p_store_id,p_reason,auth.uid());
  for item in select unnest(p_item_ids) order by 1 loop
    perform 1 from public.inventory_items where store_id=p_store_id and id=item and active for update;
    if not found then raise exception using errcode='22023',message='ITEM_NOT_ACTIVE'; end if;
    insert into public.stock_count_items(store_id,count_id,item_id,expected_qty,expected_balance_version)
      select p_store_id,p_count_id,item_id,qty,version from public.inventory_balances where store_id=p_store_id and item_id=item;
  end loop;
  perform private.finish_request(p_store_id,'start_stock_count',p_count_id,jsonb_build_object('id',p_count_id),'stock_count',p_count_id,p_reason);
  return p_count_id;
end $$;
create function public.post_stock_count(p_store_id uuid,p_key uuid,p_count_id uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; c public.stock_counts; line jsonb; snap public.stock_count_items; b public.inventory_balances; qty numeric; delta numeric; value numeric;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_stock_count',p_key,jsonb_build_object('count',p_count_id,'lines',p_lines));
  if r is not null then return r; end if;
  select * into c from public.stock_counts where store_id=p_store_id and id=p_count_id for update;
  if not found or c.status<>'draft' then raise exception 'INVALID_COUNT_STATE'; end if;
  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines)<>(select count(*) from public.stock_count_items where store_id=p_store_id and count_id=p_count_id)
    or (select count(distinct value->>'itemId') from jsonb_array_elements(p_lines))<>jsonb_array_length(p_lines) then raise exception using errcode='22023',message='INVALID_COUNT_LINES'; end if;
  for line in select value from jsonb_array_elements(p_lines) order by (value->>'itemId')::uuid loop
    select * into snap from public.stock_count_items where store_id=p_store_id and count_id=p_count_id and item_id=(line->>'itemId')::uuid;
    if not found then raise exception using errcode='22023',message='INVALID_COUNT_LINES'; end if;
    perform 1 from public.inventory_items where store_id=p_store_id and id=snap.item_id for update;
    select * into strict b from public.inventory_balances where store_id=p_store_id and item_id=snap.item_id for update;
    if b.version<>snap.expected_balance_version then raise exception 'STALE_COUNT'; end if;
    qty:=private.quantity(line->>'quantity'); delta:=qty-b.qty;
    if exists(select 1 from public.inventory_items where store_id=p_store_id and id=snap.item_id and base_unit='pcs') and qty<>trunc(qty) then raise exception using errcode='22023',message='INVALID_QUANTITY'; end if;
    if delta>0 then
      value:=private.money(line->>'value');
      if value=0 and (line->>'zeroAcknowledged')::boolean is distinct from true then raise exception using errcode='22023',message='ZERO_VALUE_ACK_REQUIRED'; end if;
    else value:=null;
    end if;
    if delta<>0 then perform private.move_stock(p_store_id,snap.item_id,delta,value,case when delta>0 then 'adjustment_in' else 'adjustment_out' end,'stock_count',p_count_id,c.reason); end if;
    update public.stock_count_items set counted_qty=qty,difference_qty=delta where store_id=p_store_id and count_id=p_count_id and item_id=snap.item_id;
  end loop;
  update public.stock_counts set status='posted',posted_at=now() where store_id=p_store_id and id=p_count_id;
  return private.finish_request(p_store_id,'post_stock_count',p_key,jsonb_build_object('id',p_count_id),'stock_count',p_count_id,c.reason);
end $$;

do $$ declare t text; begin
  foreach t in array array['inventory_items','item_unit_conversions','inventory_balances','inventory_movements','operation_requests','stock_counts','stock_count_items'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy owner_read on public.%I for select to authenticated using(private.store_role(store_id) = %L)',t,'owner');
  end loop;
end $$;
revoke all on function private.require_owner(uuid),private.quantity(text),private.money(text),private.claim_request(uuid,text,uuid,jsonb),private.finish_request(uuid,text,uuid,jsonb,text,uuid,text),private.move_stock(uuid,uuid,numeric,numeric,text,text,uuid,text) from public,anon,authenticated;
revoke all on function public.save_inventory_item(uuid,uuid,jsonb),public.post_stock(uuid,uuid,jsonb),public.start_stock_count(uuid,uuid,uuid[],text),public.post_stock_count(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_inventory_item(uuid,uuid,jsonb),public.post_stock(uuid,uuid,jsonb),public.start_stock_count(uuid,uuid,uuid[],text),public.post_stock_count(uuid,uuid,uuid,jsonb) to authenticated;
