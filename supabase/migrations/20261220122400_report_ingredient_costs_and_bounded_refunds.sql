-- Monetary refunds consume original line totals in stable item order, avoiding retroactive penny reassignment.
create or replace function private.report_rows(p_store uuid,p_kind text,p_from timestamptz,p_to timestamptz,p_bucket text,p_group text)
returns table(sort_key text,row_data jsonb) language plpgsql stable set search_path='' as $$
begin
  if p_kind in ('sales','profit','overview') then
    return query
    with metric_totals as (
      select date_trunc(p_bucket,e.event_at at time zone 'Asia/Manila') as bucket,j.key,sum((j.value#>>'{}')::numeric) as value
      from private.financial_events e cross join lateral jsonb_each(e.metrics) j
      where e.store_id=p_store and e.event_at>=p_from and e.event_at<p_to group by bucket,j.key
    ), buckets as (select bucket,jsonb_object_agg(key,value) as metrics from metric_totals group by bucket)
    select b.bucket::text,private.derive_financials(b.metrics)||jsonb_build_object('period',to_char(b.bucket,case when p_bucket='hour' then 'YYYY-MM-DD HH24:MI' else 'YYYY-MM-DD' end)) from buckets b;
  elsif p_kind='products' then
    return query
    with refunds as (select r.*,sum(r.amount_minor) over(partition by r.store_id,r.order_id order by r.posted_at,r.id rows unbounded preceding) as cumulative_refund from public.order_refunds r where r.store_id=p_store), events as (
      select i.variant_id,i.product_name,i.variant_name,i.flavor,i.category_name_snapshot,i.quantity::numeric as units,i.subtotal_minor/100::numeric as gross,i.discount_minor/100::numeric as discount,0::numeric as refund,
        coalesce(c.cogs,0)::numeric as cost
      from public.order_items i join public.orders o on o.store_id=i.store_id and o.id=i.order_id left join public.order_item_costs c on c.store_id=i.store_id and c.order_item_id=i.id
      where i.store_id=p_store and o.paid_at>=p_from and o.paid_at<p_to
      union all
      select i.variant_id,i.product_name,i.variant_name,i.flavor,i.category_name_snapshot,0::numeric,0::numeric,0::numeric,
        case when o.total_minor>0 then (least(i.line_total_minor,greatest(0,r.cumulative_refund-(i.cumulative-i.line_total_minor)))-least(i.line_total_minor,greatest(0,r.cumulative_refund-r.amount_minor-(i.cumulative-i.line_total_minor))))/100 else 0 end,
        0::numeric
      from refunds r join public.orders o on o.store_id=r.store_id and o.id=r.order_id
      cross join lateral(select x.*,sum(x.line_total_minor) over(order by x.id) as cumulative from public.order_items x where x.store_id=o.store_id and x.order_id=o.id) i
      where r.store_id=p_store and r.posted_at>=p_from and r.posted_at<p_to
      union all
      select i.variant_id,i.product_name,i.variant_name,i.flavor,i.category_name_snapshot,0::numeric,0::numeric,0::numeric,0::numeric,-r.value_snapshot
      from public.order_stock_returns r join public.order_items i on i.store_id=r.store_id and i.id=r.order_item_id
      where r.store_id=p_store and r.posted_at>=p_from and r.posted_at<p_to
    ), grouped as (
      select case when p_group='variant' then e.variant_id::text else '' end as variant_key,case when p_group='variant' then e.product_name else '' end as product,
        case when p_group='variant' then e.variant_name else '' end as variant,
        case when p_group in ('variant','flavor') then e.flavor else '' end as flavor,
        case when p_group in ('variant','category') then e.category_name_snapshot else '' end as category,
        sum(e.units) as units,sum(e.gross) as gross,sum(e.discount) as discount,sum(e.refund) as refund,sum(e.cost) as cost
      from events e group by 1,2,3,4,5
    )
    select jsonb_build_array(g.variant_key,g.product,g.variant,g.flavor,g.category)::text,jsonb_build_object('variant_id',g.variant_key,'product',g.product,'variant',g.variant,'flavor',g.flavor,'category',g.category,'units',g.units::text,'gross_sales',g.gross::text,'discounts',g.discount::text,'refunds',g.refund::text,'net_sales',(g.gross-g.discount-g.refund)::text,'cogs',g.cost::text,'gross_profit',(g.gross-g.discount-g.refund-g.cost)::text) from grouped g;
  elsif p_kind='inventory' then
    return query
    select i.name||i.id::text,jsonb_build_object('item',i.name,'sku',i.sku,'unit',i.base_unit,'active',i.active::text,'on_hand',b.qty::text,'current_value',b.inventory_value::text,'reorder_point',i.reorder_point::text,'low_stock',(i.active and b.qty<=i.reorder_point)::text,
      'window_received',coalesce(m.received,0)::text,'window_usage',coalesce(m.used,0)::text,'window_wastage',coalesce(m.waste,0)::text,'window_wastage_value',coalesce(m.waste_value,0)::text,'count_variance',coalesce(m.count_variance,0)::text,'window_movement',coalesce(m.net,0)::text)
    from public.inventory_items i join public.inventory_balances b on b.store_id=i.store_id and b.item_id=i.id
    left join lateral(select sum(x.signed_qty) filter(where x.signed_qty>0) as received,sum(-x.signed_qty) filter(where x.movement_type in ('sale_issue','production_input')) as used,sum(-x.signed_qty) filter(where x.movement_type='wastage') as waste,sum(-x.signed_value) filter(where x.movement_type='wastage') as waste_value,sum(x.signed_qty) filter(where x.reference_type='stock_count') as count_variance,sum(x.signed_qty) as net from public.inventory_movements x where x.store_id=i.store_id and x.item_id=i.id and x.posted_at>=p_from and x.posted_at<p_to) m on true
    where i.store_id=p_store;
  elsif p_kind='purchasing' and p_group='ingredient' then
    return query
    select i.name||i.id::text,jsonb_build_object('item',i.name,'sku',i.sku,'unit',i.base_unit,
      'received_quantity',sum(m.signed_qty)::text,'received_value',sum(m.signed_value)::text)
    from public.inventory_movements m join public.inventory_items i on i.store_id=m.store_id and i.id=m.item_id
    where m.store_id=p_store and m.posted_at>=p_from and m.posted_at<p_to
      and (m.movement_type='purchase_receipt' or (m.movement_type='reversal' and m.reference_type='purchase'))
    group by i.id,i.name,i.sku,i.base_unit;
  elsif p_kind='purchasing' then
    return query
    select lpad(p.document_no::text,20,'0'),jsonb_build_object('purchase_no',p.document_no::text,'supplier',s.name,'reference',p.supplier_reference,'status',p.status,'posted_at',coalesce(to_char(p.posted_at at time zone 'Asia/Manila','YYYY-MM-DD HH24:MI:SS'),''),'original_value',(p.total_minor/100::numeric)::text,'window_received',coalesce(m.received,0)::text,'window_paid',coalesce(pay.paid,0)::text,'window_refunded',coalesce(pay.refunded,0)::text,'window_return_credit',coalesce(ret.credit,0)::text,'window_return_variance',coalesce(ret.variance,0)::text,'current_outstanding',(p.outstanding_minor/100::numeric)::text,'current_supplier_credit',(p.supplier_credit_minor/100::numeric)::text)
    from public.purchase_balances p join public.suppliers s on s.store_id=p.store_id and s.id=p.supplier_id
    left join lateral(select sum(x.signed_value) as received from public.inventory_movements x where x.store_id=p.store_id and x.reference_type='purchase' and x.reference_id=p.id and x.movement_type in ('purchase_receipt','reversal') and x.posted_at>=p_from and x.posted_at<p_to) m on true
    left join lateral(select sum(x.amount_minor/100::numeric) filter(where x.kind='payment') as paid,sum(x.amount_minor/100::numeric) filter(where x.kind='refund') as refunded from public.supplier_payments x where x.store_id=p.store_id and x.purchase_id=p.id and x.posted_at>=p_from and x.posted_at<p_to) pay on true
    left join lateral(select sum(x.supplier_credit_minor/100::numeric) as credit,sum(x.valuation_variance) as variance from public.purchase_returns x where x.store_id=p.store_id and x.purchase_id=p.id and x.posted_at>=p_from and x.posted_at<p_to) ret on true
    where p.store_id=p_store and (m.received is not null or pay.paid is not null or pay.refunded is not null or ret.credit is not null);
  elsif p_kind='expenses' then
    return query
    with events as (
      select e.category_name_snapshot as category,e.classification,e.payment_method as method,e.amount_minor/100::numeric as amount from public.expenses e where e.store_id=p_store and e.paid_at>=p_from and e.paid_at<p_to
      union all
      select e.category_name_snapshot,e.classification,e.payment_method,-e.amount_minor/100::numeric from public.expense_reversals r join public.expenses e on e.store_id=r.store_id and e.id=r.expense_id where r.store_id=p_store and r.posted_at>=p_from and r.posted_at<p_to
    )
    select e.category||e.classification||e.method,jsonb_build_object('category',e.category,'classification',e.classification,'method',e.method,'net_paid',sum(e.amount)::text) from events e group by e.category,e.classification,e.method;
  elsif p_kind='cashflow' then
    return query
    select '0'||e.method,jsonb_build_object('section','Actual business cash flow','reference',e.method,'method',e.method,'status','','period','','inflow',coalesce(sum((e.metrics->>'cash_in')::numeric),0)::text,'outflow',coalesce(sum((e.metrics->>'cash_out')::numeric),0)::text,'net_flow',(coalesce(sum((e.metrics->>'cash_in')::numeric),0)-coalesce(sum((e.metrics->>'cash_out')::numeric),0))::text,'opening_cash','','expected_cash','','counted_cash','','difference','')
    from private.financial_events e where e.store_id=p_store and e.event_at>=p_from and e.event_at<p_to and e.method<>'' group by e.method
    union all
    select '1'||s.opened_at::text||s.id::text,jsonb_build_object('section','Full shift reconciliation','reference','Shift '||s.document_no::text,'method','Cash','status',s.status,'period',to_char(s.opened_at at time zone 'Asia/Manila','YYYY-MM-DD HH24:MI:SS'),'inflow','','outflow','','net_flow','','opening_cash',(s.opening_minor/100::numeric)::text,'expected_cash',(s.current_expected_minor/100::numeric)::text,'counted_cash',case when s.counted_minor is null then '' else (s.counted_minor/100::numeric)::text end,'difference',case when s.difference_minor is null then '' else (s.difference_minor/100::numeric)::text end)
    from public.register_summary s where s.store_id=p_store and s.opened_at<p_to and (s.closed_at is null or s.closed_at>=p_from);
  else raise exception using errcode='22023',message='INVALID_REPORT';
  end if;
end $$;

create or replace function public.report_data(p_store_id uuid,p_kind text,p_from date,p_through date,p_page integer default 0,p_page_size integer default 20,p_export boolean default false,p_group text default 'variant',p_bucket text default 'day') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare from_ts timestamptz;to_ts timestamptz;result jsonb;
begin
  if private.store_role(p_store_id) is distinct from 'owner' then raise exception using errcode='42501',message='OWNER_REQUIRED'; end if;
  if p_kind is null or p_kind not in ('sales','products','inventory','purchasing','expenses','profit','cashflow','overview') or p_from is null or p_through is null or not isfinite(p_from) or not isfinite(p_through) or p_through<p_from or p_page is null or p_page<0 or p_page_size is null or p_page_size not between 1 and 100 or p_group is null or p_group not in ('variant','flavor','category','ingredient') or p_bucket is null or p_bucket not in ('day','hour') or p_export is null then raise exception using errcode='22023',message='INVALID_REPORT'; end if;
  from_ts:=p_from::timestamp at time zone 'Asia/Manila';to_ts:=(p_through+1)::timestamp at time zone 'Asia/Manila';
  with all_rows as materialized(select * from private.report_rows(p_store_id,p_kind,from_ts,to_ts,p_bucket,p_group)),selected as(select * from all_rows order by case when p_kind='products' then (row_data->>'net_sales')::numeric end desc nulls last,sort_key limit case when p_export then null else p_page_size end offset case when p_export then 0 else p_page::bigint*p_page_size end)
  select jsonb_build_object('rows',coalesce((select jsonb_agg(row_data order by case when p_kind='products' then (row_data->>'net_sales')::numeric end desc nulls last,sort_key) from selected),'[]'::jsonb),'total',(select count(*) from all_rows),'summary',private.period_financials(p_store_id,from_ts,to_ts),'from',p_from,'through',p_through,'timezone','Asia/Manila') into result;
  return result||jsonb_build_object('payments',(
    select jsonb_agg(to_jsonb(x) order by x.method) from (
      select methods.method,coalesce(sum((e.metrics->>'cash_in')::numeric) filter(where e.kind='sale'),0)::text as received,
        coalesce(sum((e.metrics->>'cash_out')::numeric) filter(where e.kind='refund'),0)::text as refunded
      from (values('Cash'),('GCash')) methods(method)
      left join private.financial_events e on e.store_id=p_store_id and e.method=methods.method and e.kind in ('sale','refund') and e.event_at>=from_ts and e.event_at<to_ts
      group by methods.method
    ) x
  ));
end $$;
