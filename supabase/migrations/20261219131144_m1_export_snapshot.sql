-- A single statement snapshot prevents pagination races during exports. Decimal text preserves ledger precision.
create or replace function public.export_inventory_movements(p_store_id uuid,p_item_id uuid,p_from timestamptz default null,p_to timestamptz default null,p_kind text default '') returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('posted_at',m.posted_at,'movement_type',m.movement_type,'signed_qty',m.signed_qty::text,'signed_value',m.signed_value::text,'reason',m.reason) order by m.posted_at desc,m.id),'[]'::jsonb)
  from public.inventory_movements m where m.store_id=p_store_id and m.item_id=p_item_id
    and (p_from is null or m.posted_at>=p_from) and (p_to is null or m.posted_at<p_to) and (p_kind='' or m.movement_type=p_kind)
$$;
