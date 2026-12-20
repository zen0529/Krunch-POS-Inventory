create or replace function public.post_order_stock_return(p_store_id uuid,p_key uuid,p_order_item_id uuid,p_item_id uuid,p_quantity text,p_reason text,p_safe_unopened boolean) returns jsonb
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
  select coalesce(sum(t.qty),0),coalesce(sum(t.value_snapshot),0) into returned_qty,returned_value from public.order_stock_returns t where t.store_id=p_store_id and t.order_item_id=p_order_item_id and t.item_id=p_item_id;
  if qty<=0 or returned_qty+qty>source.qty then raise exception 'EXCESS_RETURN'; end if;
  if not exists(select 1 from public.inventory_items where store_id=p_store_id and id=p_item_id and base_unit=source.base_unit_snapshot) then raise exception using errcode='22023',message='STALE_RETURN_UNIT'; end if;
  value:=case when returned_qty+qty=source.qty then source.value_snapshot-returned_value else round(qty*source.value_snapshot/source.qty,8) end;
  movement:=private.move_stock(p_store_id,p_item_id,qty,value,'authorized_return','order_item',p_order_item_id,btrim(p_reason));
  insert into public.order_stock_returns(store_id,order_item_id,item_id,qty,value_snapshot,base_unit_snapshot,original_movement_id,movement_id,reason,actor)
    values(p_store_id,p_order_item_id,p_item_id,qty,value,source.base_unit_snapshot,source.movement_id,movement,btrim(p_reason),auth.uid()) returning id into result;
  return private.finish_request(p_store_id,'post_order_stock_return',p_key,jsonb_build_object('id',result,'movementId',movement,'quantity',qty,'value',value),'order_stock_return',result,btrim(p_reason));
end $$;
