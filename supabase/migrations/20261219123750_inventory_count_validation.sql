create or replace function public.post_stock_count(p_store_id uuid,p_key uuid,p_count_id uuid,p_lines jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb; c public.stock_counts; line jsonb; snap public.stock_count_items; b public.inventory_balances; qty numeric; delta numeric; receipt_value numeric;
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
      receipt_value:=private.money(line->>'value');
      if receipt_value=0 and (line->>'zeroAcknowledged')::boolean is distinct from true then raise exception using errcode='22023',message='ZERO_VALUE_ACK_REQUIRED'; end if;
    else receipt_value:=null;
    end if;
    if delta<>0 then perform private.move_stock(p_store_id,snap.item_id,delta,receipt_value,case when delta>0 then 'adjustment_in' else 'adjustment_out' end,'stock_count',p_count_id,c.reason); end if;
    update public.stock_count_items set counted_qty=qty,difference_qty=delta where store_id=p_store_id and count_id=p_count_id and item_id=snap.item_id;
  end loop;
  update public.stock_counts set status='posted',posted_at=now() where store_id=p_store_id and id=p_count_id;
  return private.finish_request(p_store_id,'post_stock_count',p_key,jsonb_build_object('id',p_count_id),'stock_count',p_count_id,c.reason);
end $$;
