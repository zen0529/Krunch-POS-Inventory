-- Lock the output and all inputs in UUID order before validating or editing a recipe.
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
  on conflict(id) do update set kind=excluded.kind,target_variant_id=excluded.target_variant_id,output_item_id=excluded.output_item_id,name=excluded.name,yield_base_qty=excluded.yield_base_qty,output_unit_snapshot=excluded.output_unit_snapshot,revision=recipes.revision+1;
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
