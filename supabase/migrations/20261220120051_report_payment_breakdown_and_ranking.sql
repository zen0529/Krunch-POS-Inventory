create or replace function public.report_data(p_store_id uuid,p_kind text,p_from date,p_through date,p_page integer default 0,p_page_size integer default 20,p_export boolean default false,p_group text default 'variant',p_bucket text default 'day') returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare from_ts timestamptz;to_ts timestamptz;result jsonb;
begin
  if private.store_role(p_store_id) is distinct from 'owner' then raise exception using errcode='42501',message='OWNER_REQUIRED'; end if;
  if p_kind is null or p_kind not in ('sales','products','inventory','purchasing','expenses','profit','cashflow','overview') or p_from is null or p_through is null or not isfinite(p_from) or not isfinite(p_through) or p_through<p_from or p_page is null or p_page<0 or p_page_size is null or p_page_size not between 1 and 100 or p_group is null or p_group not in ('variant','flavor','category') or p_bucket is null or p_bucket not in ('day','hour') or p_export is null then raise exception using errcode='22023',message='INVALID_REPORT'; end if;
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
