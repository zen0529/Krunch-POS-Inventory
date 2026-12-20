create or replace function public.reverse_purchase(p_store_id uuid,p_key uuid,p_purchase_id uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; p public.purchases; line public.purchase_items; b public.inventory_balances; receipt public.inventory_movements; remaining_qty numeric; remaining_value numeric;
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
    remaining_qty:=b.qty-receipt.signed_qty; remaining_value:=b.inventory_value-receipt.signed_value;
    if remaining_qty<0 or remaining_value<0 or (remaining_qty=0 and remaining_value<>0) then raise exception 'UNSAFE_REVERSAL'; end if;
    insert into public.inventory_movements(store_id,item_id,signed_qty,signed_value,unit_cost_snapshot,movement_type,reference_type,reference_id,actor,reversal_of,reason)
      values(p_store_id,line.item_id,-receipt.signed_qty,-receipt.signed_value,receipt.unit_cost_snapshot,'reversal','purchase',p_purchase_id,auth.uid(),receipt.id,p_reason);
    update public.inventory_balances set qty=remaining_qty,inventory_value=remaining_value,last_known_unit_cost=case when remaining_qty>0 then remaining_value/remaining_qty else b.last_known_unit_cost end,version=b.version+1,updated_at=now()
      where store_id=p_store_id and item_id=line.item_id;
  end loop;
  update public.purchases set status='reversed' where store_id=p_store_id and id=p_purchase_id;
  return private.finish_request(p_store_id,'reverse_purchase',p_key,jsonb_build_object('id',p_purchase_id),'purchase',p_purchase_id,p_reason);
end $$;
