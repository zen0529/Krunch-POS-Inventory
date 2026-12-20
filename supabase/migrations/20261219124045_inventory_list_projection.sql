-- Invoker semantics preserve owner-only RLS, including nested balance reads.
create function public.inventory_list(p_store_id uuid,p_status text default '')
returns setof public.inventory_items language sql stable security invoker set search_path = '' as $$
  select i.* from public.inventory_items i
  join public.inventory_balances b on b.store_id=i.store_id and b.item_id=i.id
  where i.store_id=p_store_id and (
    p_status='' or (p_status='out' and b.qty=0) or (p_status='low' and b.qty>0 and b.qty<=i.reorder_point)
  )
$$;
revoke all on function public.inventory_list(uuid,text) from public,anon,authenticated;
grant execute on function public.inventory_list(uuid,text) to authenticated;

create function private.protect_posted_count() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name='stock_counts' then
    if old.status='posted' then raise exception 'IMMUTABLE_HISTORY'; end if;
  elsif exists(select 1 from public.stock_counts where store_id=old.store_id and id=old.count_id and status='posted') then
    raise exception 'IMMUTABLE_HISTORY';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function private.protect_posted_count() from public,anon,authenticated;
create trigger stock_counts_posted_immutable before update or delete on public.stock_counts for each row execute function private.protect_posted_count();
create trigger stock_count_items_posted_immutable before update or delete on public.stock_count_items for each row execute function private.protect_posted_count();
