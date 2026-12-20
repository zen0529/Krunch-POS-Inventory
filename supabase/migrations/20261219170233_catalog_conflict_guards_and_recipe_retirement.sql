create or replace function public.save_category(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.categories; r jsonb;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_category',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  select * into old from public.categories where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='CATEGORY_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_CATALOG'; end if;
  insert into public.categories(id,store_id,name,active) values(p_id,p_store_id,btrim(p_input->>'name'),(p_input->>'active')::boolean)
  on conflict(id) do update set name=excluded.name,active=excluded.active,version=categories.version+1,updated_at=now() where categories.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='CATEGORY_NOT_FOUND'; end if;
  return private.finish_request(p_store_id,'save_category',p_key,jsonb_build_object('id',p_id),'category',p_id,'Save category');
end $$;
create or replace function public.save_product(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.products; r jsonb; image text:=p_input->>'imagePath';
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_product',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  select * into old from public.products where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='PRODUCT_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_CATALOG'; end if;
  perform 1 from public.categories where store_id=p_store_id and id=(p_input->>'categoryId')::uuid and (active or (p_input->>'active')::boolean=false);
  if not found then raise exception using errcode='22023',message='CATEGORY_NOT_ACTIVE'; end if;
  if image is null or (image<>'' and (image !~ ('^'||p_store_id::text||'/'||p_id::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$') or not exists(
    select 1 from storage.objects where bucket_id='product-images' and name=image and (metadata->>'size')::bigint between 1 and 5242880 and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
  ))) then raise exception using errcode='22023',message='INVALID_PRODUCT_IMAGE'; end if;
  insert into public.products(id,store_id,category_id,name,description,image_path,active)
  values(p_id,p_store_id,(p_input->>'categoryId')::uuid,btrim(p_input->>'name'),p_input->>'description',image,(p_input->>'active')::boolean)
  on conflict(id) do update set category_id=excluded.category_id,name=excluded.name,description=excluded.description,image_path=excluded.image_path,active=excluded.active,version=products.version+1,updated_at=now() where products.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='PRODUCT_NOT_FOUND'; end if;
  return private.finish_request(p_store_id,'save_product',p_key,jsonb_build_object('id',p_id),'product',p_id,'Save product');
end $$;
create or replace function public.save_variant(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.product_variants; r jsonb;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_variant',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  select * into old from public.product_variants where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='VARIANT_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_CATALOG'; end if;
  if old.id is not null and old.product_id is distinct from (p_input->>'productId')::uuid then raise exception using errcode='22023',message='VARIANT_PRODUCT_LOCKED'; end if;
  perform 1 from public.products p join public.categories c on c.store_id=p.store_id and c.id=p.category_id
    where p.store_id=p_store_id and p.id=(p_input->>'productId')::uuid and ((p.active and c.active) or (p_input->>'active')::boolean=false);
  if not found then raise exception using errcode='22023',message='PRODUCT_NOT_ACTIVE'; end if;
  insert into public.product_variants(id,store_id,product_id,sku,name,flavor,portion_size,price_minor,active)
  values(p_id,p_store_id,(p_input->>'productId')::uuid,upper(btrim(p_input->>'sku')),btrim(p_input->>'name'),p_input->>'flavor',p_input->>'portionSize',(private.money(p_input->>'price')*100)::bigint,(p_input->>'active')::boolean)
  on conflict(id) do update set sku=excluded.sku,name=excluded.name,flavor=excluded.flavor,portion_size=excluded.portion_size,price_minor=excluded.price_minor,active=excluded.active,version=product_variants.version+1,updated_at=now() where product_variants.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='VARIANT_NOT_FOUND'; end if;
  return private.finish_request(p_store_id,'save_variant',p_key,jsonb_build_object('id',p_id),'variant',p_id,'Save variant');
end $$;
create or replace function public.save_recipe(p_store_id uuid,p_key uuid,p_id uuid,p_revision bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.recipes; r jsonb; line jsonb; item public.inventory_items; target uuid; target_unit text; factor numeric; entered numeric; normalized numeric; yield_qty numeric;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_recipe',p_key,jsonb_build_object('id',p_id,'revision',p_revision,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'recipes',0));
  select * into old from public.recipes where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='RECIPE_NOT_FOUND'; end if;
  if old.status<>'draft' then raise exception 'IMMUTABLE_RECIPE'; end if;
  if coalesce(old.revision,0) is distinct from p_revision then raise exception 'STALE_RECIPE'; end if;
  if p_input->>'kind' is null or p_input->>'kind' not in ('sale','production') or jsonb_typeof(p_input->'lines') is distinct from 'array' or jsonb_array_length(p_input->'lines') not between 1 and 100 then raise exception using errcode='22023',message='INVALID_RECIPE'; end if;
  target:=(p_input->>'targetId')::uuid; yield_qty:=private.quantity(p_input->>'yield');
  perform 1 from public.inventory_items where store_id=p_store_id and (id=target or id in(select (value->>'itemId')::uuid from jsonb_array_elements(p_input->'lines'))) order by id for update;
  if p_input->>'kind'='sale' then
    perform 1 from public.product_variants v join public.products p on p.store_id=v.store_id and p.id=v.product_id join public.categories c on c.store_id=p.store_id and c.id=p.category_id
      where v.store_id=p_store_id and v.id=target and v.active and p.active and c.active;
    if not found then raise exception using errcode='22023',message='VARIANT_NOT_ACTIVE'; end if;
    target_unit:='servings';
  else
    select base_unit into target_unit from public.inventory_items where store_id=p_store_id and id=target and active and type='prepared' for update;
    if not found then raise exception using errcode='22023',message='PREPARED_ITEM_REQUIRED'; end if;
  end if;
  insert into public.recipes(id,store_id,kind,target_variant_id,output_item_id,name,yield_base_qty,output_unit_snapshot)
  values(p_id,p_store_id,p_input->>'kind',case when target_unit='servings' then target end,case when target_unit<>'servings' then target end,btrim(p_input->>'name'),yield_qty,target_unit)
  on conflict(id) do update set kind=excluded.kind,target_variant_id=excluded.target_variant_id,output_item_id=excluded.output_item_id,name=excluded.name,yield_base_qty=excluded.yield_base_qty,output_unit_snapshot=excluded.output_unit_snapshot,revision=recipes.revision+1 where recipes.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='RECIPE_NOT_FOUND'; end if;
  delete from public.recipe_items where store_id=p_store_id and recipe_id=p_id;
  for line in select value from jsonb_array_elements(p_input->'lines') order by (value->>'itemId')::uuid loop
    select * into item from public.inventory_items where store_id=p_store_id and id=(line->>'itemId')::uuid and active for update;
    if not found then raise exception using errcode='22023',message='ITEM_NOT_ACTIVE'; end if;
    if item.id=target and target_unit<>'servings' then raise exception 'CYCLIC_RECIPE'; end if;
    entered:=private.quantity(line->>'quantity');
    if line->>'unit'=item.base_unit then factor:=1;
    else
      select factor_to_base_unit into factor from public.item_unit_conversions where store_id=p_store_id and item_id=item.id and label=lower(line->>'unit');
      if not found then raise exception using errcode='22023',message='CONVERSION_NOT_FOUND'; end if;
    end if;
    normalized:=entered*factor;
    if normalized<>round(normalized,6) or (item.base_unit='pcs' and normalized<>trunc(normalized)) then raise exception using errcode='22023',message='INVALID_QUANTITY'; end if;
    insert into public.recipe_items(store_id,recipe_id,input_item_id,entered_qty,entered_unit,conversion_snapshot,base_qty,base_unit_snapshot)
      values(p_store_id,p_id,item.id,entered,line->>'unit',factor,normalized,item.base_unit);
  end loop;
  return private.finish_request(p_store_id,'save_recipe',p_key,jsonb_build_object('id',p_id),'recipe',p_id,'Save recipe draft');
end $$;
create function public.retire_recipe(p_store_id uuid,p_key uuid,p_id uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'retire_recipe',p_key,jsonb_build_object('id',p_id,'reason',p_reason));
  if r is not null then return r; end if;
  if p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception using errcode='22023',message='REASON_REQUIRED'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'recipes',0));
  update public.recipes set status='retired' where store_id=p_store_id and id=p_id and status='active';
  if not found then raise exception 'RECIPE_NOT_ACTIVE'; end if;
  return private.finish_request(p_store_id,'retire_recipe',p_key,jsonb_build_object('id',p_id),'recipe',p_id,p_reason);
end $$;
revoke all on function public.retire_recipe(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.retire_recipe(uuid,uuid,uuid,text) to authenticated;
