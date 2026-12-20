create table public.suppliers (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  name text not null check(length(btrim(name)) between 1 and 120),
  contact text not null default '' check(length(contact)<=120),
  phone text not null default '' check(length(phone)<=40),
  email text not null default '' check(length(email)<=254),
  address text not null default '' check(length(address)<=500),
  notes text not null default '' check(length(notes)<=1000),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique(store_id,id)
);
create index suppliers_store_name on public.suppliers(store_id,name);
create table public.purchases (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  supplier_id uuid not null,
  document_no bigint generated always as identity,
  status text not null default 'draft' check(status in ('draft','posted','reversed')),
  total_minor bigint not null default 0 check(total_minor>=0),
  supplier_reference text not null check(length(supplier_reference)<=120),
  receipt_date date not null,
  notes text not null check(length(notes)<=1000),
  version bigint not null default 1,
  actor uuid not null,
  created_at timestamptz not null default now(),
  posted_at timestamptz,
  unique(store_id,id),
  foreign key(store_id,supplier_id) references public.suppliers(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id)
);
create index purchases_store_date on public.purchases(store_id,created_at desc,id);
create index purchases_supplier on public.purchases(store_id,supplier_id);
create index purchases_actor on public.purchases(store_id,actor);
create table public.purchase_items (
  store_id uuid not null,
  purchase_id uuid not null,
  item_id uuid not null,
  entered_qty numeric(20,6) not null check(entered_qty>0),
  entered_unit text not null,
  conversion_snapshot numeric(20,6) not null check(conversion_snapshot>0),
  base_qty numeric(20,6) not null check(base_qty>0),
  line_total_minor bigint not null check(line_total_minor>=0),
  receipt_balance_version bigint,
  primary key(store_id,purchase_id,item_id),
  foreign key(store_id,purchase_id) references public.purchases(store_id,id),
  foreign key(store_id,item_id) references public.inventory_items(store_id,id)
);
create index purchase_items_item on public.purchase_items(store_id,item_id);
create table public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  purchase_id uuid not null,
  amount_minor bigint not null check(amount_minor>0),
  kind text not null check(kind in ('payment','refund')),
  method text not null check(method in ('Cash','GCash','Other')),
  reference text not null default '' check(length(reference)<=120),
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  actor uuid not null,
  posted_at timestamptz not null default now(),
  foreign key(store_id,purchase_id) references public.purchases(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id)
);
create index supplier_payments_purchase on public.supplier_payments(store_id,purchase_id,posted_at desc);
create index supplier_payments_actor on public.supplier_payments(store_id,actor);
create table public.purchase_returns (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  purchase_id uuid not null,
  item_id uuid not null,
  base_qty numeric(20,6) not null check(base_qty>0),
  supplier_credit_minor bigint not null check(supplier_credit_minor>=0),
  stock_value numeric(24,8) not null check(stock_value>=0),
  valuation_variance numeric(24,8) not null,
  movement_id uuid not null references public.inventory_movements(id),
  actor uuid not null,
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  posted_at timestamptz not null default now(),
  foreign key(store_id,purchase_id,item_id) references public.purchase_items(store_id,purchase_id,item_id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id)
);
create index purchase_returns_line on public.purchase_returns(store_id,purchase_id,item_id);
create index purchase_returns_movement on public.purchase_returns(movement_id);
create index purchase_returns_actor on public.purchase_returns(store_id,actor);

create view public.purchase_balances with(security_invoker=true) as
select p.*,
  coalesce(pay.paid_minor,0)::bigint as paid_minor,
  coalesce(ret.credit_minor,0)::bigint as returned_minor,
  greatest(p.total_minor-coalesce(ret.credit_minor,0)-coalesce(pay.paid_minor,0),0)::bigint as outstanding_minor,
  greatest(coalesce(pay.paid_minor,0)+coalesce(ret.credit_minor,0)-p.total_minor,0)::bigint as supplier_credit_minor
from public.purchases p
left join lateral(select sum(case when kind='payment' then amount_minor else -amount_minor end) as paid_minor from public.supplier_payments where store_id=p.store_id and purchase_id=p.id) pay on true
left join lateral(select sum(supplier_credit_minor) as credit_minor from public.purchase_returns where store_id=p.store_id and purchase_id=p.id) ret on true;
revoke all on public.purchase_balances from public,anon,authenticated;
grant select on public.purchase_balances to authenticated;

create function public.save_supplier(p_store_id uuid,p_supplier_id uuid,p_input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare old public.suppliers;
begin
  perform private.require_owner(p_store_id);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||p_supplier_id::text,0));
  select * into old from public.suppliers where store_id=p_store_id and id=p_supplier_id for update;
  insert into public.suppliers(id,store_id,name,contact,phone,email,address,notes,active)
    values(p_supplier_id,p_store_id,btrim(p_input->>'name'),p_input->>'contact',p_input->>'phone',p_input->>'email',p_input->>'address',p_input->>'notes',(p_input->>'active')::boolean)
    on conflict(id) do update set name=excluded.name,contact=excluded.contact,phone=excluded.phone,email=excluded.email,address=excluded.address,notes=excluded.notes,active=excluded.active,updated_at=now()
    where suppliers.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='SUPPLIER_NOT_FOUND'; end if;
  insert into public.audit_logs(store_id,actor,action,entity_type,entity_id,before_data,after_data)
    values(p_store_id,auth.uid(),'save_supplier','supplier',p_supplier_id,to_jsonb(old),p_input);
  return p_supplier_id;
end $$;

create function public.save_purchase(p_store_id uuid,p_purchase_id uuid,p_version bigint,p_input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare p public.purchases; line jsonb; i public.inventory_items; entered numeric; factor numeric; qty numeric; cost bigint; total bigint:=0;
begin
  perform private.require_owner(p_store_id);
  if p_purchase_id is null or jsonb_typeof(p_input->'lines') is distinct from 'array' or jsonb_array_length(p_input->'lines') not between 1 and 100 then raise exception using errcode='22023',message='INVALID_PURCHASE'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||p_purchase_id::text,0));
  select * into p from public.purchases where store_id=p_store_id and id=p_purchase_id for update;
  if found and (p.status<>'draft' or p.version<>p_version) then raise exception 'STALE_PURCHASE'; end if;
  if p.id is null and p_version<>0 then raise exception 'STALE_PURCHASE'; end if;
  perform 1 from public.suppliers where store_id=p_store_id and id=(p_input->>'supplierId')::uuid and active for share;
  if not found then raise exception using errcode='22023',message='SUPPLIER_NOT_ACTIVE'; end if;
  insert into public.purchases(id,store_id,supplier_id,supplier_reference,receipt_date,notes,actor)
    values(p_purchase_id,p_store_id,(p_input->>'supplierId')::uuid,btrim(p_input->>'reference'),(p_input->>'receiptDate')::date,p_input->>'notes',auth.uid())
    on conflict(id) do update set supplier_id=excluded.supplier_id,supplier_reference=excluded.supplier_reference,receipt_date=excluded.receipt_date,notes=excluded.notes,version=purchases.version+1
    where purchases.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='PURCHASE_NOT_FOUND'; end if;
  delete from public.purchase_items where store_id=p_store_id and purchase_id=p_purchase_id;
  for line in select value from jsonb_array_elements(p_input->'lines') order by (value->>'itemId')::uuid loop
    select * into i from public.inventory_items where store_id=p_store_id and id=(line->>'itemId')::uuid and active for update;
    if not found then raise exception using errcode='22023',message='ITEM_NOT_ACTIVE'; end if;
    entered:=private.quantity(line->>'quantity');
    if entered<=0 then raise exception using errcode='22023',message='INVALID_QUANTITY'; end if;
    if line->>'unit'=i.base_unit then factor:=1;
    else
      select factor_to_base_unit into factor from public.item_unit_conversions where store_id=p_store_id and item_id=i.id and label=lower(line->>'unit');
      if not found then raise exception using errcode='22023',message='CONVERSION_NOT_FOUND'; end if;
    end if;
    qty:=entered*factor;
    if qty<>round(qty,6) or (i.base_unit='pcs' and qty<>trunc(qty)) then raise exception using errcode='22023',message='INVALID_QUANTITY'; end if;
    cost:=(private.money(line->>'cost')*100)::bigint;
    if cost=0 and (line->>'zeroAcknowledged')::boolean is distinct from true then raise exception using errcode='22023',message='ZERO_VALUE_ACK_REQUIRED'; end if;
    insert into public.purchase_items(store_id,purchase_id,item_id,entered_qty,entered_unit,conversion_snapshot,base_qty,line_total_minor)
      values(p_store_id,p_purchase_id,i.id,entered,line->>'unit',factor,qty,cost);
    total:=total+cost;
  end loop;
  update public.purchases set total_minor=total where store_id=p_store_id and id=p_purchase_id;
  insert into public.audit_logs(store_id,actor,action,entity_type,entity_id,after_data)
    values(p_store_id,auth.uid(),'save_purchase','purchase',p_purchase_id,p_input);
  return p_purchase_id;
end $$;

create function public.post_purchase(p_store_id uuid,p_key uuid,p_purchase_id uuid,p_version bigint,p_payment text,p_method text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; p public.purchases; line public.purchase_items; payment bigint;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_purchase',p_key,jsonb_build_object('purchase',p_purchase_id,'version',p_version,'payment',p_payment,'method',p_method));
  if r is not null then return r; end if;
  select * into p from public.purchases where store_id=p_store_id and id=p_purchase_id for update;
  if not found or p.status<>'draft' or p.version<>p_version then raise exception 'STALE_PURCHASE'; end if;
  perform 1 from public.suppliers where store_id=p_store_id and id=p.supplier_id and active for share;
  if not found then raise exception using errcode='22023',message='SUPPLIER_NOT_ACTIVE'; end if;
  payment:=(private.money(p_payment)*100)::bigint;
  if payment>p.total_minor then raise exception 'EXCESS_PAYMENT'; end if;
  if p_method is null or p_method not in ('Cash','GCash','Other') then raise exception using errcode='22023',message='INVALID_PAYMENT_METHOD'; end if;
  if not exists(select 1 from public.purchase_items where store_id=p_store_id and purchase_id=p_purchase_id) then raise exception 'EMPTY_PURCHASE'; end if;
  for line in select * from public.purchase_items where store_id=p_store_id and purchase_id=p_purchase_id order by item_id loop
    perform private.move_stock(p_store_id,line.item_id,line.base_qty,line.line_total_minor/100::numeric,'purchase_receipt','purchase',p_purchase_id,'Purchase receipt');
    update public.purchase_items set receipt_balance_version=(select version from public.inventory_balances where store_id=p_store_id and item_id=line.item_id)
      where store_id=p_store_id and purchase_id=p_purchase_id and item_id=line.item_id;
  end loop;
  update public.purchases set status='posted',posted_at=now() where store_id=p_store_id and id=p_purchase_id;
  if payment>0 then insert into public.supplier_payments(store_id,purchase_id,amount_minor,kind,method,reason,actor)
    values(p_store_id,p_purchase_id,payment,'payment',p_method,'Initial purchase payment',auth.uid()); end if;
  return private.finish_request(p_store_id,'post_purchase',p_key,jsonb_build_object('id',p_purchase_id,'totalMinor',p.total_minor),'purchase',p_purchase_id,'Post purchase');
end $$;

create function public.record_supplier_payment(p_store_id uuid,p_key uuid,p_purchase_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; p public.purchase_balances; amount bigint; payment_id uuid; kind text:=p_input->>'kind'; reason text:=btrim(p_input->>'reason');
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'record_supplier_payment',p_key,jsonb_build_object('purchase',p_purchase_id,'input',p_input));
  if r is not null then return r; end if;
  perform 1 from public.purchases where store_id=p_store_id and id=p_purchase_id and status='posted' for update;
  if not found then raise exception 'INVALID_PURCHASE_STATE'; end if;
  select * into strict p from public.purchase_balances where store_id=p_store_id and id=p_purchase_id;
  amount:=(private.money(p_input->>'amount')*100)::bigint;
  if kind is null or kind not in ('payment','refund') or amount<=0 or reason is null or length(reason) not between 1 and 1000 then raise exception using errcode='22023',message='INVALID_PAYMENT'; end if;
  if (kind='payment' and amount>p.outstanding_minor) or (kind='refund' and amount>p.supplier_credit_minor) then raise exception 'EXCESS_PAYMENT'; end if;
  insert into public.supplier_payments(store_id,purchase_id,amount_minor,kind,method,reference,reason,actor)
    values(p_store_id,p_purchase_id,amount,kind,p_input->>'method',p_input->>'reference',reason,auth.uid()) returning id into payment_id;
  return private.finish_request(p_store_id,'record_supplier_payment',p_key,jsonb_build_object('id',payment_id),'supplier_payment',payment_id,reason);
end $$;

create function public.return_purchase(p_store_id uuid,p_key uuid,p_purchase_id uuid,p_item_id uuid,p_quantity text,p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; line public.purchase_items; qty numeric; prior_qty numeric; prior_credit bigint; credit bigint; movement uuid; stock numeric; return_id uuid;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'return_purchase',p_key,jsonb_build_object('purchase',p_purchase_id,'item',p_item_id,'quantity',p_quantity,'reason',p_reason));
  if r is not null then return r; end if;
  perform 1 from public.purchases where store_id=p_store_id and id=p_purchase_id and status='posted' for update;
  if not found then raise exception 'INVALID_PURCHASE_STATE'; end if;
  select * into line from public.purchase_items where store_id=p_store_id and purchase_id=p_purchase_id and item_id=p_item_id;
  if not found then raise exception using errcode='22023',message='PURCHASE_LINE_NOT_FOUND'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='REASON_REQUIRED'; end if;
  qty:=private.quantity(p_quantity);
  if qty<=0 then raise exception using errcode='22023',message='INVALID_QUANTITY'; end if;
  select coalesce(sum(base_qty),0),coalesce(sum(supplier_credit_minor),0) into prior_qty,prior_credit from public.purchase_returns where store_id=p_store_id and purchase_id=p_purchase_id and item_id=p_item_id;
  if qty+prior_qty>line.base_qty then raise exception 'EXCESS_RETURN'; end if;
  credit:=case when qty+prior_qty=line.base_qty then line.line_total_minor-prior_credit else least(round(qty*line.line_total_minor/line.base_qty)::bigint,line.line_total_minor-prior_credit) end;
  movement:=private.move_stock(p_store_id,p_item_id,-qty,null,'purchase_return','purchase',p_purchase_id,p_reason);
  select -signed_value into strict stock from public.inventory_movements where id=movement;
  insert into public.purchase_returns(store_id,purchase_id,item_id,base_qty,supplier_credit_minor,stock_value,valuation_variance,movement_id,actor,reason)
    values(p_store_id,p_purchase_id,p_item_id,qty,credit,stock,credit/100::numeric-stock,movement,auth.uid(),p_reason) returning id into return_id;
  return private.finish_request(p_store_id,'return_purchase',p_key,jsonb_build_object('id',return_id,'creditMinor',credit,'stockValue',stock,'valuationVariance',credit/100::numeric-stock),'purchase_return',return_id,p_reason);
end $$;

create function private.protect_purchase_history() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name='purchases' then
    if old.status<>'draft' then raise exception 'IMMUTABLE_HISTORY'; end if;
  elsif exists(select 1 from public.purchases where store_id=old.store_id and id=old.purchase_id and status<>'draft') then raise exception 'IMMUTABLE_HISTORY';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger purchases_posted_immutable before update or delete on public.purchases for each row execute function private.protect_purchase_history();
create trigger purchase_items_posted_immutable before update or delete on public.purchase_items for each row execute function private.protect_purchase_history();
do $$ declare t text; begin
  foreach t in array array['suppliers','purchases','purchase_items','supplier_payments','purchase_returns'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy owner_read on public.%I for select to authenticated using(private.store_role(store_id)=%L)',t,'owner');
  end loop;
  foreach t in array array['supplier_payments','purchase_returns'] loop
    execute format('create trigger immutable_history before update or delete on public.%I for each row execute function private.reject_history_change()',t);
    execute format('create trigger no_truncate before truncate on public.%I for each statement execute function private.reject_history_change()',t);
  end loop;
end $$;
revoke all on function private.protect_purchase_history() from public,anon,authenticated;
revoke all on function public.save_supplier(uuid,uuid,jsonb),public.save_purchase(uuid,uuid,bigint,jsonb),public.post_purchase(uuid,uuid,uuid,bigint,text,text),public.record_supplier_payment(uuid,uuid,uuid,jsonb),public.return_purchase(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.save_supplier(uuid,uuid,jsonb),public.save_purchase(uuid,uuid,bigint,jsonb),public.post_purchase(uuid,uuid,uuid,bigint,text,text),public.record_supplier_payment(uuid,uuid,uuid,jsonb),public.return_purchase(uuid,uuid,uuid,uuid,text,text) to authenticated;
