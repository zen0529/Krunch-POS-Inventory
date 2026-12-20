alter table public.stores add column settings_version bigint not null default 1,
  add column logo_path text not null default '',
  add column default_payment_method text not null default 'Cash' check(default_payment_method in ('Cash','GCash'));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('store-assets','store-assets',true,5242880,array['image/jpeg','image/png','image/webp']);
create policy store_asset_insert on storage.objects for insert to authenticated
with check(bucket_id='store-assets' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' and private.store_role(((storage.foldername(name))[1])::uuid)='owner');
create policy store_asset_read on storage.objects for select to authenticated
using(bucket_id='store-assets' and private.store_role(((storage.foldername(name))[1])::uuid) is not null);
-- Branding objects are retained so later profile edits cannot break old receipt snapshots.
create function public.save_business_settings(p_store_id uuid,p_key uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare previous public.stores; updated public.stores; r jsonb; logo text:=p_input->>'logoPath';
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_business_settings',p_key,jsonb_build_object('version',p_version,'input',p_input));
  if r is not null then return r; end if;
  select * into previous from public.stores where id=p_store_id for update;
  if previous.settings_version is distinct from p_version then raise exception 'STALE_SETTINGS'; end if;
  if p_input is null or jsonb_typeof(p_input)<>'object' or not(p_input ?& array['name','email','phone','address','receiptHeader','receiptFooter','logoPath','defaultPaymentMethod'])
    or exists(select 1 from jsonb_each(p_input) e where jsonb_typeof(e.value)<>'string')
    or length(btrim(p_input->>'name')) not between 1 and 120 or length(p_input->>'email')>254
    or ((p_input->>'email')<>'' and (p_input->>'email')!~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
    or length(p_input->>'phone')>40 or length(p_input->>'address')>500 or length(p_input->>'receiptHeader')>500 or length(p_input->>'receiptFooter')>500
    or p_input->>'defaultPaymentMethod' not in ('Cash','GCash') then raise exception using errcode='22023',message='INVALID_SETTINGS'; end if;
  if logo<>'' and (logo !~ ('^'||p_store_id::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$') or not exists(
    select 1 from storage.objects where bucket_id='store-assets' and name=logo and (metadata->>'size')::bigint between 1 and 5242880 and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
  )) then raise exception using errcode='22023',message='INVALID_STORE_LOGO'; end if;
  update public.stores set name=btrim(p_input->>'name'),contact_email=btrim(p_input->>'email'),contact_phone=btrim(p_input->>'phone'),address=p_input->>'address',receipt_header=p_input->>'receiptHeader',receipt_footer=p_input->>'receiptFooter',logo_path=logo,default_payment_method=p_input->>'defaultPaymentMethod',settings_version=settings_version+1,updated_at=now()
  where id=p_store_id returning * into updated;
  return private.finish_request(p_store_id,'save_business_settings',p_key,jsonb_build_object('id',p_store_id,'version',updated.settings_version,'before',to_jsonb(previous),'after',to_jsonb(updated)),'store',p_store_id,'Save business profile and payment default');
end $$;
create or replace function public.save_expense_category(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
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
  if p_id is null or p_input is null or jsonb_typeof(p_input)<>'object' or not(p_input ?& array['name','classification','active'])
    or jsonb_typeof(p_input->'name')<>'string' or jsonb_typeof(p_input->'classification')<>'string' or jsonb_typeof(p_input->'active')<>'boolean'
    or length(btrim(p_input->>'name')) not between 1 and 120 or p_input->>'classification' not in ('operating','capital') then raise exception using errcode='22023',message='INVALID_EXPENSE_CATEGORY'; end if;
  insert into public.expense_categories(id,store_id,name,default_classification,active)
    values(p_id,p_store_id,btrim(p_input->>'name'),p_input->>'classification',(p_input->>'active')::boolean)
    on conflict(id) do update set name=excluded.name,default_classification=excluded.default_classification,active=excluded.active,version=expense_categories.version+1 where expense_categories.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='EXPENSE_CATEGORY_NOT_FOUND'; end if;
  insert into public.audit_logs(store_id,actor,action,entity_type,entity_id,before_data,after_data)
    values(p_store_id,auth.uid(),'expense_category_details','expense_category',p_id,to_jsonb(old),p_input);
  return private.finish_request(p_store_id,'save_expense_category',p_key,jsonb_build_object('id',p_id),'expense_category',p_id,'Save expense category');
end $$;
revoke all on function public.save_business_settings(uuid,uuid,bigint,jsonb),public.save_expense_category(uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.save_business_settings(uuid,uuid,bigint,jsonb),public.save_expense_category(uuid,uuid,uuid,bigint,jsonb) to authenticated;
