create or replace function public.save_purchase(p_store_id uuid,p_purchase_id uuid,p_version bigint,p_input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare p public.purchases; line jsonb; i public.inventory_items; entered numeric; factor numeric; qty numeric; cost bigint; total bigint:=0;
begin
  perform private.require_owner(p_store_id);
  if p_purchase_id is null or jsonb_typeof(p_input->'lines') is distinct from 'array' or jsonb_array_length(p_input->'lines') not between 1 and 100 then raise exception using errcode='22023',message='INVALID_PURCHASE'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||p_purchase_id::text,0));
  select * into p from public.purchases where store_id=p_store_id and id=p_purchase_id for update;
  if found and (p.status<>'draft' or p.version is distinct from p_version) then raise exception 'STALE_PURCHASE'; end if;
  if p.id is null and p_version is distinct from 0 then raise exception 'STALE_PURCHASE'; end if;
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

create or replace function public.post_purchase(p_store_id uuid,p_key uuid,p_purchase_id uuid,p_version bigint,p_payment text,p_method text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; p public.purchases; line public.purchase_items; payment bigint;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_purchase',p_key,jsonb_build_object('purchase',p_purchase_id,'version',p_version,'payment',p_payment,'method',p_method));
  if r is not null then return r; end if;
  select * into p from public.purchases where store_id=p_store_id and id=p_purchase_id for update;
  if not found or p.status<>'draft' or p.version is distinct from p_version then raise exception 'STALE_PURCHASE'; end if;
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

