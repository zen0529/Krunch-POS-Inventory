create table public.expense_categories (
  id uuid primary key default gen_random_uuid(), store_id uuid not null references public.stores(id),
  name text not null check(length(btrim(name)) between 1 and 120),
  default_classification text not null check(default_classification in ('operating','capital')),
  active boolean not null default true, version bigint not null default 1,
  unique(store_id,id)
);
create unique index expense_category_name on public.expense_categories(store_id,lower(name));
create function private.seed_expense_categories() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.expense_categories(store_id,name,default_classification)
  select new.id,name,case when name='Equipment' then 'capital' else 'operating' end
  from unnest(array['Electricity','Water','LPG','Transport','Labor','Rent','Marketing','Other operating costs','Equipment']) name;
  return new;
end $$;
create trigger store_expense_defaults after insert on public.stores for each row execute function private.seed_expense_categories();
insert into public.expense_categories(store_id,name,default_classification)
select s.id,c.name,case when c.name='Equipment' then 'capital' else 'operating' end
from public.stores s cross join unnest(array['Electricity','Water','LPG','Transport','Labor','Rent','Marketing','Other operating costs','Equipment']) c(name);
create table public.expenses (
  id uuid primary key, store_id uuid not null references public.stores(id),
  expense_no bigint generated always as identity,
  category_id uuid not null, category_name_snapshot text not null,
  classification text not null check(classification in ('operating','capital')),
  description text not null check(length(btrim(description)) between 1 and 500),
  amount_minor bigint not null check(amount_minor between 1 and 99999999999999),
  payment_method text not null check(payment_method in ('Cash','GCash','Other')),
  paid_at timestamptz not null, posted_at timestamptz not null default now(),
  receipt_path text not null default '', notes text not null check(length(notes)<=1000),
  register_shift_id uuid, actor uuid not null,
  unique(store_id,id),unique(store_id,expense_no),
  foreign key(store_id,category_id) references public.expense_categories(store_id,id),
  foreign key(store_id,register_shift_id) references public.register_shifts(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id),
  check(register_shift_id is null or payment_method='Cash')
);
create index expenses_paid on public.expenses(store_id,paid_at desc,id);
create index expenses_category on public.expenses(store_id,category_id);
create index expenses_shift on public.expenses(store_id,register_shift_id);
create index expenses_actor on public.expenses(store_id,actor);
create table public.expense_reversals (
  id uuid primary key default gen_random_uuid(), store_id uuid not null, expense_id uuid not null,
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  register_shift_id uuid, actor uuid not null, posted_at timestamptz not null default now(),
  unique(store_id,expense_id),
  foreign key(store_id,expense_id) references public.expenses(store_id,id),
  foreign key(store_id,register_shift_id) references public.register_shifts(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id)
);
create index expense_reversals_date on public.expense_reversals(store_id,posted_at,id);
create index expense_reversals_shift on public.expense_reversals(store_id,register_shift_id);
create index expense_reversals_actor on public.expense_reversals(store_id,actor);
do $$ declare t text; begin
  foreach t in array array['expense_categories','expenses','expense_reversals'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy owner_read on public.%I for select to authenticated using(private.store_role(store_id)=''owner'')',t);
  end loop;
  foreach t in array array['expenses','expense_reversals'] loop
    execute format('create trigger immutable_history before update or delete on public.%I for each row execute function private.reject_history_change()',t);
    execute format('create trigger no_truncate before truncate on public.%I for each statement execute function private.reject_history_change()',t);
  end loop;
end $$;
create view public.expense_summary with(security_invoker=true) as
select e.*,case when r.id is null then 'paid' else 'reversed' end as status,
r.id as reversal_id,r.posted_at as reversed_at,r.reason as reversal_reason
from public.expenses e left join public.expense_reversals r on r.store_id=e.store_id and r.expense_id=e.id;
revoke all on public.expense_summary from public,anon,authenticated;
grant select on public.expense_summary to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('expense-receipts','expense-receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy expense_receipt_insert on storage.objects for insert to authenticated
with check(bucket_id='expense-receipts' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$' and private.store_role(((storage.foldername(name))[1])::uuid)='owner');
create policy expense_receipt_read on storage.objects for select to authenticated
using(bucket_id='expense-receipts' and private.store_role(((storage.foldername(name))[1])::uuid)='owner');
-- Receipt objects are immutable evidence; no client update/delete policy, even after a reversal.
create function public.save_expense_category(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; old public.expense_categories;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_expense_category',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'expense-categories',0));
  select * into old from public.expense_categories where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='EXPENSE_CATEGORY_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_EXPENSE_CATEGORY'; end if;
  insert into public.expense_categories(id,store_id,name,default_classification,active)
    values(p_id,p_store_id,btrim(p_input->>'name'),p_input->>'classification',(p_input->>'active')::boolean)
    on conflict(id) do update set name=excluded.name,default_classification=excluded.default_classification,active=excluded.active,version=expense_categories.version+1 where expense_categories.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='EXPENSE_CATEGORY_NOT_FOUND'; end if;
  insert into public.audit_logs(store_id,actor,action,entity_type,entity_id,before_data,after_data)
    values(p_store_id,auth.uid(),'expense_category_details','expense_category',p_id,to_jsonb(old),p_input);
  return private.finish_request(p_store_id,'save_expense_category',p_key,jsonb_build_object('id',p_id),'expense_category',p_id,'Save expense category');
end $$;
create function public.post_expense(p_store_id uuid,p_key uuid,p_expense_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; category public.expense_categories; amount bigint; paid timestamptz; shift_id uuid; shift public.register_shifts; receipt text:=p_input->>'receiptPath'; number bigint;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_expense',p_key,jsonb_build_object('id',p_expense_id,'input',p_input));
  if r is not null then return r; end if;
  if (p_input->>'confirmed')::boolean is distinct from true then raise exception using errcode='22023',message='ACTUAL_EXPENSE_REQUIRED'; end if;
  amount:=(private.money(p_input->>'amount')*100)::bigint;
  paid:=(p_input->>'paidAt')::timestamptz;
  if amount<=0 or paid is null or not isfinite(paid) or paid>clock_timestamp()+interval '1 minute' or (p_input->>'classification') is null or p_input->>'classification' not in ('operating','capital') or (p_input->>'method') is null or p_input->>'method' not in ('Cash','GCash','Other') then raise exception using errcode='22023',message='INVALID_EXPENSE'; end if;
  select * into category from public.expense_categories where store_id=p_store_id and id=(p_input->>'categoryId')::uuid for share;
  if not found or not category.active then raise exception using errcode='22023',message='EXPENSE_CATEGORY_NOT_ACTIVE'; end if;
  shift_id:=nullif(p_input->>'shiftId','')::uuid;
  if shift_id is not null then
    select * into shift from public.register_shifts where store_id=p_store_id and id=shift_id for update;
    if not found or shift.status<>'open' then raise exception 'SHIFT_CLOSED'; end if;
    if p_input->>'method'<>'Cash' or paid<shift.opened_at then raise exception using errcode='22023',message='INVALID_EXPENSE_SHIFT'; end if;
  end if;
  if receipt is null or (receipt<>'' and (receipt !~ ('^'||p_store_id::text||'/'||p_expense_id::text||'/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$') or not exists(select 1 from storage.objects where bucket_id='expense-receipts' and name=receipt and (metadata->>'size')::bigint between 1 and 5242880 and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp','application/pdf')))) then raise exception using errcode='22023',message='INVALID_EXPENSE_RECEIPT'; end if;
  insert into public.expenses(id,store_id,category_id,category_name_snapshot,classification,description,amount_minor,payment_method,paid_at,notes,receipt_path,register_shift_id,actor)
    values(p_expense_id,p_store_id,category.id,category.name,p_input->>'classification',btrim(p_input->>'description'),amount,p_input->>'method',paid,p_input->>'notes',receipt,shift_id,auth.uid()) returning expense_no into number;
  if shift_id is not null then perform private.append_register_movement(p_store_id,shift_id,'expense',-amount,'expense',p_expense_id,'Actual drawer expense: '||(p_input->>'description')); end if;
  return private.finish_request(p_store_id,'post_expense',p_key,jsonb_build_object('id',p_expense_id,'number',number,'amountMinor',amount),'expense',p_expense_id,'Record actual expense');
exception when invalid_text_representation or datetime_field_overflow then raise exception using errcode='22023',message='INVALID_EXPENSE';
end $$;
create function public.reverse_expense(p_store_id uuid,p_key uuid,p_expense_id uuid,p_reason text,p_confirmed boolean,p_shift_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb; expense public.expenses; result uuid; shift public.register_shifts;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'reverse_expense',p_key,jsonb_build_object('expense',p_expense_id,'reason',p_reason,'confirmed',p_confirmed,'shift',p_shift_id));
  if r is not null then return r; end if;
  if p_confirmed is distinct from true then raise exception using errcode='22023',message='ACTUAL_EXPENSE_REVERSAL_REQUIRED'; end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='REASON_REQUIRED'; end if;
  if p_shift_id is not null then
    select * into shift from public.register_shifts where store_id=p_store_id and id=p_shift_id for update;
    if not found or shift.status<>'open' then raise exception 'SHIFT_CLOSED'; end if;
  end if;
  select * into expense from public.expenses where store_id=p_store_id and id=p_expense_id for update;
  if not found then raise exception using errcode='42501',message='EXPENSE_NOT_FOUND'; end if;
  if exists(select 1 from public.expense_reversals where store_id=p_store_id and expense_id=p_expense_id) then raise exception 'EXPENSE_ALREADY_REVERSED'; end if;
  if (expense.register_shift_id is not null and p_shift_id is null) or (p_shift_id is not null and expense.payment_method<>'Cash') then raise exception using errcode='22023',message='INVALID_EXPENSE_SHIFT'; end if;
  insert into public.expense_reversals(store_id,expense_id,reason,register_shift_id,actor)
    values(p_store_id,p_expense_id,btrim(p_reason),p_shift_id,auth.uid()) returning id into result;
  if p_shift_id is not null then perform private.append_register_movement(p_store_id,p_shift_id,'expense_reversal',expense.amount_minor,'expense_reversal',result,btrim(p_reason)); end if;
  return private.finish_request(p_store_id,'reverse_expense',p_key,jsonb_build_object('id',result),'expense_reversal',result,btrim(p_reason));
end $$;
revoke all on function private.seed_expense_categories() from public,anon,authenticated;
revoke all on function public.save_expense_category(uuid,uuid,uuid,bigint,jsonb),public.post_expense(uuid,uuid,uuid,jsonb),public.reverse_expense(uuid,uuid,uuid,text,boolean,uuid) from public,anon,authenticated;
grant execute on function public.save_expense_category(uuid,uuid,uuid,bigint,jsonb),public.post_expense(uuid,uuid,uuid,jsonb),public.reverse_expense(uuid,uuid,uuid,text,boolean,uuid) to authenticated;
