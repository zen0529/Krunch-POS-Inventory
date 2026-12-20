alter table public.purchases add constraint purchase_total_browser_precision check(total_minor<=9007199254740991);
create or replace function private.protect_purchase_history() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name='purchases' then
    if old.status<>'draft' and not (tg_op='UPDATE' and old.status='posted' and new.status='reversed' and to_jsonb(old)-'status'=to_jsonb(new)-'status') then raise exception 'IMMUTABLE_HISTORY'; end if;
  elsif exists(select 1 from public.purchases where store_id=old.store_id and id=old.purchase_id and status<>'draft') then raise exception 'IMMUTABLE_HISTORY';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create function public.reverse_purchase(p_store_id uuid,p_key uuid,p_purchase_id uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; p public.purchases; line public.purchase_items; b public.inventory_balances; receipt public.inventory_movements; qty numeric; value numeric;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'reverse_purchase',p_key,jsonb_build_object('purchase',p_purchase_id,'reason',p_reason));
  if r is not null then return r; end if;
  select * into p from public.purchases where store_id=p_store_id and id=p_purchase_id for update;
  if not found or p.status<>'posted' then raise exception 'INVALID_PURCHASE_STATE'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='REASON_REQUIRED'; end if;
  if exists(select 1 from public.supplier_payments where store_id=p_store_id and purchase_id=p_purchase_id)
    or exists(select 1 from public.purchase_returns where store_id=p_store_id and purchase_id=p_purchase_id) then raise exception 'UNSAFE_REVERSAL'; end if;
  for line in select * from public.purchase_items where store_id=p_store_id and purchase_id=p_purchase_id order by item_id loop
    perform 1 from public.inventory_items where store_id=p_store_id and id=line.item_id for update;
    select * into strict b from public.inventory_balances where store_id=p_store_id and item_id=line.item_id for update;
    if b.version<>line.receipt_balance_version then raise exception 'UNSAFE_REVERSAL'; end if;
    select * into strict receipt from public.inventory_movements where store_id=p_store_id and item_id=line.item_id and reference_type='purchase' and reference_id=p_purchase_id and movement_type='purchase_receipt';
    qty:=b.qty-receipt.signed_qty; value:=b.inventory_value-receipt.signed_value;
    if qty<0 or value<0 or (qty=0 and value<>0) then raise exception 'UNSAFE_REVERSAL'; end if;
    insert into public.inventory_movements(store_id,item_id,signed_qty,signed_value,unit_cost_snapshot,movement_type,reference_type,reference_id,actor,reversal_of,reason)
      values(p_store_id,line.item_id,-receipt.signed_qty,-receipt.signed_value,receipt.unit_cost_snapshot,'reversal','purchase',p_purchase_id,auth.uid(),receipt.id,p_reason);
    update public.inventory_balances set qty=qty,inventory_value=value,last_known_unit_cost=case when qty>0 then value/qty else b.last_known_unit_cost end,version=b.version+1,updated_at=now()
      where store_id=p_store_id and item_id=line.item_id;
  end loop;
  update public.purchases set status='reversed' where store_id=p_store_id and id=p_purchase_id;
  return private.finish_request(p_store_id,'reverse_purchase',p_key,jsonb_build_object('id',p_purchase_id),'purchase',p_purchase_id,p_reason);
end $$;
revoke all on function public.reverse_purchase(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.reverse_purchase(uuid,uuid,uuid,text) to authenticated;

create or replace view public.purchase_balances with(security_invoker=true) as
select p.*,
  coalesce(pay.paid_minor,0)::bigint as paid_minor,
  coalesce(ret.credit_minor,0)::bigint as returned_minor,
  case when p.status='posted' then greatest(p.total_minor-coalesce(ret.credit_minor,0)-coalesce(pay.paid_minor,0),0) else 0 end::bigint as outstanding_minor,
  case when p.status='posted' then greatest(coalesce(pay.paid_minor,0)+coalesce(ret.credit_minor,0)-p.total_minor,0) else 0 end::bigint as supplier_credit_minor
from public.purchases p
left join lateral(select sum(case when kind='payment' then amount_minor else -amount_minor end) as paid_minor from public.supplier_payments where store_id=p.store_id and purchase_id=p.id) pay on true
left join lateral(select sum(supplier_credit_minor) as credit_minor from public.purchase_returns where store_id=p.store_id and purchase_id=p.id) ret on true;
create view public.supplier_balances with(security_invoker=true) as
select s.*,coalesce(p.outstanding_minor,0)::bigint as outstanding_minor,coalesce(p.credit_minor,0)::bigint as supplier_credit_minor
from public.suppliers s left join lateral(
  select sum(outstanding_minor) as outstanding_minor,sum(supplier_credit_minor) as credit_minor
  from public.purchase_balances where store_id=s.store_id and supplier_id=s.id and status='posted'
) p on true;
revoke all on public.supplier_balances from public,anon,authenticated;
grant select on public.supplier_balances to authenticated;
