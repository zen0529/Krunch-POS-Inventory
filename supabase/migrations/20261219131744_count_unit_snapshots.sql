alter table public.stock_count_items add column base_unit_snapshot text;
alter table public.stock_count_items disable trigger stock_count_items_posted_immutable;
update public.stock_count_items c set base_unit_snapshot=i.base_unit from public.inventory_items i where i.store_id=c.store_id and i.id=c.item_id;
alter table public.stock_count_items enable trigger stock_count_items_posted_immutable;
alter table public.stock_count_items alter column base_unit_snapshot set not null;
alter table public.stock_count_items add constraint count_base_unit check(base_unit_snapshot in ('g','mL','pcs'));
create function private.snapshot_count_unit() returns trigger language plpgsql set search_path = '' as $$
begin
  select base_unit into strict new.base_unit_snapshot from public.inventory_items where store_id=new.store_id and id=new.item_id;
  return new;
end $$;
create function private.validate_count_unit() returns trigger language plpgsql set search_path = '' as $$
begin
  perform 1 from public.inventory_items where store_id=old.store_id and id=old.item_id and base_unit=old.base_unit_snapshot;
  if not found then raise exception 'STALE_COUNT'; end if;
  return new;
end $$;
revoke all on function private.snapshot_count_unit(),private.validate_count_unit() from public,anon,authenticated;
create trigger stock_count_unit_snapshot before insert on public.stock_count_items for each row execute function private.snapshot_count_unit();
create trigger stock_count_unit_validation before update on public.stock_count_items for each row execute function private.validate_count_unit();
