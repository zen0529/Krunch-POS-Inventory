create view public.order_return_availability with(security_invoker=true) as
select c.*,i.order_id,items.name as item_name,
coalesce(r.qty,0)::numeric(20,6) as returned_qty,
coalesce(r.value,0)::numeric(24,8) as returned_value,
(c.qty-coalesce(r.qty,0))::numeric(20,6) as available_qty
from public.order_item_consumptions c
join public.order_items i on i.store_id=c.store_id and i.id=c.order_item_id
join public.inventory_items items on items.store_id=c.store_id and items.id=c.item_id
left join lateral(select sum(t.qty) as qty,sum(t.value_snapshot) as value from public.order_stock_returns t where t.store_id=c.store_id and t.order_item_id=c.order_item_id and t.item_id=c.item_id) r on true;
revoke all on public.order_return_availability from public,anon,authenticated;
grant select on public.order_return_availability to authenticated;
