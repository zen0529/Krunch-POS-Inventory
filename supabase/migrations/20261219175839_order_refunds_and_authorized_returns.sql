create table public.order_refunds (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  amount_minor bigint not null check(amount_minor between 1 and 99999999999999),
  method text not null check(method in ('Cash','GCash')),
  register_shift_id uuid,
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  actor uuid not null,
  posted_at timestamptz not null default now(),
  unique(store_id,id),
  foreign key(store_id,order_id) references public.orders(store_id,id),
  foreign key(store_id,register_shift_id) references public.register_shifts(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id),
  check((method='Cash' and register_shift_id is not null) or (method='GCash' and register_shift_id is null))
);
create index order_refunds_order on public.order_refunds(store_id,order_id,posted_at,id);
create index order_refunds_date on public.order_refunds(store_id,posted_at,id);
create index order_refunds_shift on public.order_refunds(store_id,register_shift_id);
create index order_refunds_actor on public.order_refunds(store_id,actor);
alter table public.order_refunds enable row level security;
revoke all on public.order_refunds from public,anon,authenticated;
grant select on public.order_refunds to authenticated;
create policy refund_read on public.order_refunds for select to authenticated
using(exists(select 1 from public.orders o where o.store_id=order_refunds.store_id and o.id=order_refunds.order_id));
create trigger refund_immutable before update or delete on public.order_refunds for each row execute function private.reject_history_change();
create trigger refund_no_truncate before truncate on public.order_refunds for each statement execute function private.reject_history_change();
create view public.order_financials with(security_invoker=true) as
select o.*,coalesce(r.refunded,0)::bigint as refunded_minor,(o.total_minor-coalesce(r.refunded,0))::bigint as net_paid_minor,
case when coalesce(r.refunded,0)=0 then 'paid' when r.refunded=o.total_minor then 'refunded' else 'partially_refunded' end as financial_status
from public.orders o left join lateral(select sum(amount_minor) as refunded from public.order_refunds where store_id=o.store_id and order_id=o.id) r on true;
revoke all on public.order_financials from public,anon,authenticated;
grant select on public.order_financials to authenticated;
create function public.post_order_refund(p_store_id uuid,p_key uuid,p_order_id uuid,p_amount text,p_reason text,p_confirmed boolean,p_shift_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; payment public.payments; amount bigint; refunded numeric; refund uuid; shift public.register_shifts;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_order_refund',p_key,jsonb_build_object('order',p_order_id,'amount',p_amount,'reason',p_reason,'confirmed',p_confirmed,'shift',p_shift_id));
  if r is not null then return r; end if;
  if p_confirmed is distinct from true then raise exception using errcode='22023',message='ACTUAL_REFUND_REQUIRED'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='REASON_REQUIRED'; end if;
  amount:=(private.money(p_amount)*100)::bigint;
  if amount<=0 then raise exception using errcode='22023',message='INVALID_VALUE'; end if;
  select * into payment from public.payments where store_id=p_store_id and order_id=p_order_id;
  if not found then raise exception using errcode='42501',message='ORDER_NOT_FOUND'; end if;
  -- Drawer precedes order, matching checkout/close lock order.
  if payment.method='Cash' then
    select * into shift from public.register_shifts where store_id=p_store_id and id=p_shift_id for update;
    if not found or shift.status<>'open' then raise exception 'SHIFT_CLOSED'; end if;
  elsif p_shift_id is not null then raise exception using errcode='22023',message='INVALID_REFUND_SHIFT';
  end if;
  perform 1 from public.orders where store_id=p_store_id and id=p_order_id for update;
  select coalesce(sum(amount_minor),0) into refunded from public.order_refunds where store_id=p_store_id and order_id=p_order_id;
  if amount+refunded>payment.amount_minor then raise exception 'EXCESS_REFUND'; end if;
  insert into public.order_refunds(store_id,order_id,amount_minor,method,register_shift_id,reason,actor)
    values(p_store_id,p_order_id,amount,payment.method,p_shift_id,btrim(p_reason),auth.uid()) returning id into refund;
  if payment.method='Cash' then perform private.append_register_movement(p_store_id,p_shift_id,'cash_refund',-amount,'order_refund',refund,btrim(p_reason)); end if;
  return private.finish_request(p_store_id,'post_order_refund',p_key,jsonb_build_object('id',refund,'amountMinor',amount,'method',payment.method),'order_refund',refund,btrim(p_reason));
end $$;
revoke all on function public.post_order_refund(uuid,uuid,uuid,text,text,boolean,uuid) from public,anon,authenticated;
grant execute on function public.post_order_refund(uuid,uuid,uuid,text,text,boolean,uuid) to authenticated;

create table public.order_stock_returns (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_item_id uuid not null,
  item_id uuid not null,
  qty numeric(20,6) not null check(qty>0),
  value_snapshot numeric(24,8) not null check(value_snapshot>=0),
  base_unit_snapshot text not null,
  original_movement_id uuid not null references public.inventory_movements(id),
  movement_id uuid not null unique references public.inventory_movements(id),
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  actor uuid not null,
  posted_at timestamptz not null default now(),
  foreign key(store_id,order_item_id,item_id) references public.order_item_consumptions(store_id,order_item_id,item_id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id)
);
create index order_stock_returns_source on public.order_stock_returns(store_id,order_item_id,item_id);
create index order_stock_returns_date on public.order_stock_returns(store_id,posted_at,id);
create index order_stock_returns_actor on public.order_stock_returns(store_id,actor);
create index order_stock_returns_original on public.order_stock_returns(original_movement_id);
alter table public.order_stock_returns enable row level security;
revoke all on public.order_stock_returns from public,anon,authenticated;
grant select on public.order_stock_returns to authenticated;
create policy stock_return_owner on public.order_stock_returns for select to authenticated using(private.store_role(store_id)='owner');
create trigger stock_return_immutable before update or delete on public.order_stock_returns for each row execute function private.reject_history_change();
create trigger stock_return_no_truncate before truncate on public.order_stock_returns for each statement execute function private.reject_history_change();
create function public.post_order_stock_return(p_store_id uuid,p_key uuid,p_order_item_id uuid,p_item_id uuid,p_quantity text,p_reason text,p_safe_unopened boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; source public.order_item_consumptions; returned_qty numeric; returned_value numeric; qty numeric; value numeric; movement uuid; result uuid;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_order_stock_return',p_key,jsonb_build_object('orderItem',p_order_item_id,'item',p_item_id,'quantity',p_quantity,'reason',p_reason,'safeUnopened',p_safe_unopened));
  if r is not null then return r; end if;
  if p_safe_unopened is distinct from true then raise exception using errcode='22023',message='SAFE_UNOPENED_REQUIRED'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='REASON_REQUIRED'; end if;
  qty:=private.quantity(p_quantity);
  -- Item serializes returns with checkout and every stock operation; no order/drawer lock is needed.
  perform 1 from public.inventory_items where store_id=p_store_id and id=p_item_id for update;
  select * into source from public.order_item_consumptions where store_id=p_store_id and order_item_id=p_order_item_id and item_id=p_item_id;
  if not found then raise exception using errcode='42501',message='CONSUMPTION_NOT_FOUND'; end if;
  select coalesce(sum(qty),0),coalesce(sum(value_snapshot),0) into returned_qty,returned_value from public.order_stock_returns where store_id=p_store_id and order_item_id=p_order_item_id and item_id=p_item_id;
  if qty<=0 or returned_qty+qty>source.qty then raise exception 'EXCESS_RETURN'; end if;
  if not exists(select 1 from public.inventory_items where store_id=p_store_id and id=p_item_id and base_unit=source.base_unit_snapshot) then raise exception using errcode='22023',message='STALE_RETURN_UNIT'; end if;
  value:=case when returned_qty+qty=source.qty then source.value_snapshot-returned_value else round(qty*source.value_snapshot/source.qty,8) end;
  movement:=private.move_stock(p_store_id,p_item_id,qty,value,'authorized_return','order_item',p_order_item_id,btrim(p_reason));
  insert into public.order_stock_returns(store_id,order_item_id,item_id,qty,value_snapshot,base_unit_snapshot,original_movement_id,movement_id,reason,actor)
    values(p_store_id,p_order_item_id,p_item_id,qty,value,source.base_unit_snapshot,source.movement_id,movement,btrim(p_reason),auth.uid()) returning id into result;
  return private.finish_request(p_store_id,'post_order_stock_return',p_key,jsonb_build_object('id',result,'movementId',movement,'quantity',qty,'value',value),'order_stock_return',result,btrim(p_reason));
end $$;
revoke all on function public.post_order_stock_return(uuid,uuid,uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.post_order_stock_return(uuid,uuid,uuid,uuid,text,text,boolean) to authenticated;

create or replace view public.register_summary with(security_invoker=true) as
select s.*,coalesce(s.expected_minor,s.opening_minor+coalesce(m.net,0))::bigint as current_expected_minor,
  coalesce(m.cash_sales,0)::bigint as cash_sales_minor,coalesce(m.cash_refunds,0)::bigint as cash_refunds_minor,
  coalesce(m.pay_ins,0)::bigint as pay_ins_minor,coalesce(m.pay_outs,0)::bigint as pay_outs_minor,
  coalesce((select sum(p.amount_minor) from public.orders o join public.payments p on p.store_id=o.store_id and p.order_id=o.id where o.store_id=s.store_id and o.register_shift_id=s.id and p.method='GCash'),0)::bigint as gcash_sales_minor
from public.register_shifts s left join lateral (
  select sum(amount_minor) as net,
    sum(amount_minor) filter(where kind='cash_sale') as cash_sales,
    sum(-amount_minor) filter(where kind='cash_refund') as cash_refunds,
    sum(amount_minor) filter(where kind in ('pay_in','expense_reversal')) as pay_ins,
    sum(-amount_minor) filter(where kind in ('pay_out','expense')) as pay_outs
  from public.register_movements where store_id=s.store_id and shift_id=s.id
) m on true;
