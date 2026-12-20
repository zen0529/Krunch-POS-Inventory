alter table public.purchases add constraint purchase_receipt_finite check(isfinite(receipt_date));
alter table public.purchase_items add column base_unit_snapshot text;
-- Backfill new metadata only; posted quantities and values remain unchanged.
alter table public.purchase_items disable trigger purchase_items_posted_immutable;
update public.purchase_items p set base_unit_snapshot=i.base_unit from public.inventory_items i where i.store_id=p.store_id and i.id=p.item_id;
alter table public.purchase_items enable trigger purchase_items_posted_immutable;
alter table public.purchase_items alter column base_unit_snapshot set not null;
alter table public.purchase_items add constraint purchase_base_unit check(base_unit_snapshot in ('g','mL','pcs'));
create function private.snapshot_purchase_unit() returns trigger language plpgsql set search_path = '' as $$
begin
  select base_unit into strict new.base_unit_snapshot from public.inventory_items where store_id=new.store_id and id=new.item_id;
  return new;
end $$;
create function private.validate_purchase_unit() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.movement_type='purchase_receipt' then
    perform 1 from public.purchase_items p join public.inventory_items i on i.store_id=p.store_id and i.id=p.item_id
      where p.store_id=new.store_id and p.purchase_id=new.reference_id and p.item_id=new.item_id and p.base_unit_snapshot=i.base_unit;
    if not found then raise exception 'STALE_PURCHASE_UNIT'; end if;
  end if;
  return new;
end $$;
revoke all on function private.snapshot_purchase_unit(),private.validate_purchase_unit() from public,anon,authenticated;
create trigger purchase_item_unit_snapshot before insert on public.purchase_items for each row execute function private.snapshot_purchase_unit();
create trigger purchase_receipt_unit_validation before insert on public.inventory_movements for each row execute function private.validate_purchase_unit();

create function public.purchase_list(p_store_id uuid,p_search text default '') returns setof public.purchase_balances
language sql stable security invoker set search_path = '' as $$
  select p.* from public.purchase_balances p join public.suppliers s on s.store_id=p.store_id and s.id=p.supplier_id
  where p.store_id=p_store_id and (p.supplier_reference ilike '%'||p_search||'%' or s.name ilike '%'||p_search||'%'
    or 'PO-'||lpad(p.document_no::text,5,'0') ilike '%'||p_search||'%')
$$;
revoke all on function public.purchase_list(uuid,text) from public,anon,authenticated;
grant execute on function public.purchase_list(uuid,text) to authenticated;

create function public.export_inventory_movements(p_store_id uuid,p_item_id uuid,p_from timestamptz default null,p_to timestamptz default null,p_kind text default '') returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(m) order by m.posted_at desc,m.id),'[]'::jsonb) from public.inventory_movements m
  where m.store_id=p_store_id and m.item_id=p_item_id and (p_from is null or m.posted_at>=p_from)
    and (p_to is null or m.posted_at<p_to) and (p_kind='' or m.movement_type=p_kind)
$$;
revoke all on function public.export_inventory_movements(uuid,uuid,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.export_inventory_movements(uuid,uuid,timestamptz,timestamptz,text) to authenticated;
