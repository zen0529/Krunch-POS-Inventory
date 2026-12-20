-- New receipts capture branding at checkout; legacy receipts remain explicitly uncaptured.
alter table public.orders add column receipt_profile jsonb not null default '{}'::jsonb check(jsonb_typeof(receipt_profile)='object');
alter table public.categories add column sort_order integer not null default 0 check(sort_order between 0 and 9999);
create or replace function public.post_checkout(p_store_id uuid,p_key uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_role text; v_result jsonb; v_shift public.register_shifts; v_variant record; v_recipe public.recipes; v_line jsonb; v_lines jsonb:='[]'::jsonb; v_consumptions jsonb:='[]'::jsonb; v_item_line jsonb; v_need record; v_input record; v_order uuid:=gen_random_uuid(); v_order_no bigint; v_order_item uuid; v_movement uuid; v_issue public.inventory_movements; v_quantity integer; v_subtotal numeric:=0; v_discount bigint; v_total bigint; v_tendered bigint; v_change bigint:=0; v_cumulative bigint:=0; v_previous_discount bigint:=0; v_allocation bigint; v_cost numeric(24,8):=0; v_required numeric; v_method text:=p_input->'payment'->>'method'; v_reference text:=btrim(coalesce(p_input->'payment'->>'reference',''));
begin
  v_role:=private.require_member(p_store_id);
  v_result:=private.claim_request(p_store_id,'post_checkout',p_key,p_input);
  if v_result is not null then return v_result; end if;
  if jsonb_typeof(p_input->'lines') is distinct from 'array' or jsonb_array_length(p_input->'lines') not between 1 and 100 or p_input->>'orderType' is null or p_input->>'orderType' not in ('pickup','delivery','dine-in') or p_input->>'notes' is null or length(p_input->>'notes')>1000 then raise exception using errcode='22023',message='INVALID_CHECKOUT'; end if;
  if exists(select 1 from jsonb_array_elements(p_input->'lines') e group by e->>'variantId' having count(*)>1) then raise exception using errcode='22023',message='DUPLICATE_CART_VARIANT'; end if;
  select * into v_shift from public.register_shifts s where s.store_id=p_store_id and s.id=(p_input->>'shiftId')::uuid for update;
  if not found or v_shift.status<>'open' then raise exception 'SHIFT_CLOSED'; end if;
  if v_shift.cashier_id<>auth.uid() then raise exception using errcode='42501',message='OWN_SHIFT_REQUIRED'; end if;
  -- All checkout paths use shift, recipe state, catalog state, then sorted inventory locks.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'recipes',0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  for v_line in select value from jsonb_array_elements(p_input->'lines') loop
    if v_line->>'quantity' is null or v_line->>'quantity' !~ '^[1-9][0-9]{0,3}$' then raise exception using errcode='22023',message='INVALID_ORDER_QUANTITY'; end if;
    v_quantity:=(v_line->>'quantity')::integer;
    select v.*,p.name as product_name,c.id as category_id,c.name as category_name into v_variant from public.product_variants v
      join public.products p on p.store_id=v.store_id and p.id=v.product_id join public.categories c on c.store_id=p.store_id and c.id=p.category_id
      where v.store_id=p_store_id and v.id=(v_line->>'variantId')::uuid and v.active and p.active and c.active;
    if not found then raise exception 'VARIANT_NOT_ACTIVE'; end if;
    select * into v_recipe from public.recipes r where r.store_id=p_store_id and r.target_variant_id=v_variant.id and r.kind='sale' and r.status='active';
    if not found then raise exception 'RECIPE_NOT_ACTIVE'; end if;
    if v_variant.price_minor is distinct from (v_line->>'priceMinor')::bigint or v_recipe.id is distinct from (v_line->>'recipeId')::uuid then raise exception 'STALE_QUOTE'; end if;
    v_subtotal:=v_subtotal+v_variant.price_minor*v_quantity;
    if v_subtotal>99999999999999 then raise exception 'ORDER_AMOUNT_LIMIT'; end if;
    v_lines:=v_lines||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'variantId',v_variant.id,'recipeId',v_recipe.id,'yield',v_recipe.yield_base_qty,'productName',v_variant.product_name,'categoryId',v_variant.category_id,'categoryName',v_variant.category_name,'variantName',v_variant.name,'flavor',v_variant.flavor,'portionSize',v_variant.portion_size,'sku',v_variant.sku,'quantity',v_quantity,'priceMinor',v_variant.price_minor,'subtotalMinor',v_variant.price_minor*v_quantity));
  end loop;
  v_discount:=(private.money(p_input->>'discount')*100)::bigint;
  if v_discount>0 and v_role<>'owner' then raise exception using errcode='42501',message='DISCOUNT_OWNER_REQUIRED'; end if;
  if v_discount>v_subtotal then raise exception using errcode='22023',message='EXCESS_DISCOUNT'; end if;
  v_total:=v_subtotal::bigint-v_discount;
  if v_method is null or v_method not in ('Cash','GCash') or length(v_reference)>120 then raise exception using errcode='22023',message='INVALID_PAYMENT_METHOD'; end if;
  if v_method='Cash' then
    v_tendered:=(private.money(p_input->'payment'->>'tendered')*100)::bigint;
    if v_tendered<v_total then raise exception using errcode='22023',message='INSUFFICIENT_TENDER'; end if;
    v_change:=v_tendered-v_total;
  elsif (p_input->'payment'->>'received')::boolean is distinct from true then raise exception using errcode='22023',message='GCASH_CONFIRMATION_REQUIRED';
  end if;
  perform 1 from public.inventory_items i where i.store_id=p_store_id and i.id in (
    select l.input_item_id from jsonb_array_elements(v_lines) q join public.recipe_items l on l.store_id=p_store_id and l.recipe_id=(q->>'recipeId')::uuid
  ) order by i.id for update;
  if exists(select 1 from jsonb_array_elements(v_lines) q where not exists(select 1 from public.recipe_items l where l.store_id=p_store_id and l.recipe_id=(q->>'recipeId')::uuid)) then raise exception 'INVALID_RECIPE_INPUT'; end if;
  for v_need in
    select l.input_item_id,sum(round(l.base_qty*(q->>'quantity')::integer/(q->>'yield')::numeric,6)) as required,
      bool_and(i.active and i.base_unit=l.base_unit_snapshot and round(l.base_qty*(q->>'quantity')::integer/(q->>'yield')::numeric,6)>0 and (i.base_unit<>'pcs' or l.base_qty/(q->>'yield')::numeric=trunc(l.base_qty/(q->>'yield')::numeric))) as valid
    from jsonb_array_elements(v_lines) q join public.recipe_items l on l.store_id=p_store_id and l.recipe_id=(q->>'recipeId')::uuid
    join public.inventory_items i on i.store_id=l.store_id and i.id=l.input_item_id group by l.input_item_id order by l.input_item_id
  loop
    if not v_need.valid then raise exception 'INVALID_RECIPE_INPUT'; end if;
    perform 1 from public.inventory_balances b where b.store_id=p_store_id and b.item_id=v_need.input_item_id and b.qty>=v_need.required;
    if not found then raise exception 'INSUFFICIENT_STOCK'; end if;
  end loop;
  -- Locks are already held for the entire cart; each item receives its immutable WAC issue snapshots.
  for v_item_line in select value from jsonb_array_elements(v_lines) loop
    v_order_item:=(v_item_line->>'id')::uuid;
    for v_input in select l.* from public.recipe_items l where l.store_id=p_store_id and l.recipe_id=(v_item_line->>'recipeId')::uuid order by l.input_item_id loop
      v_required:=round(v_input.base_qty*(v_item_line->>'quantity')::integer/(v_item_line->>'yield')::numeric,6);
      v_movement:=private.move_stock(p_store_id,v_input.input_item_id,-v_required,null,'sale_issue','order',v_order,'Paid checkout');
      select * into strict v_issue from public.inventory_movements m where m.id=v_movement;
      v_cost:=v_cost-v_issue.signed_value;
      v_consumptions:=v_consumptions||jsonb_build_array(jsonb_build_object('orderItemId',v_order_item,'itemId',v_input.input_item_id,'qty',v_required,'unit',v_input.base_unit_snapshot,'unitCost',v_issue.unit_cost_snapshot,'value',-v_issue.signed_value,'movementId',v_movement));
    end loop;
  end loop;
  insert into public.orders(id,store_id,register_shift_id,subtotal_minor,discount_minor,total_minor,order_type,notes,actor,receipt_profile)
    values(v_order,p_store_id,v_shift.id,v_subtotal::bigint,v_discount,v_total,p_input->>'orderType',p_input->>'notes',auth.uid(),(select jsonb_build_object('name',s.name,'email',coalesce(s.contact_email,''),'phone',coalesce(s.contact_phone,''),'address',coalesce(s.address,''),'header',s.receipt_header,'footer',s.receipt_footer,'logoPath',s.logo_path) from public.stores s where s.id=p_store_id)) returning order_no into v_order_no;
  for v_item_line in select value from jsonb_array_elements(v_lines) loop
    v_cumulative:=v_cumulative+(v_item_line->>'subtotalMinor')::bigint;
    v_allocation:=case when v_subtotal>0 then floor(v_discount::numeric*v_cumulative/v_subtotal)::bigint-v_previous_discount else 0 end;
    v_previous_discount:=v_previous_discount+v_allocation;
    insert into public.order_items(id,store_id,order_id,variant_id,recipe_version_id,product_name,variant_name,flavor,portion_size,sku,quantity,unit_price_minor,subtotal_minor,discount_minor,line_total_minor,category_id,category_name_snapshot)
      values((v_item_line->>'id')::uuid,p_store_id,v_order,(v_item_line->>'variantId')::uuid,(v_item_line->>'recipeId')::uuid,v_item_line->>'productName',v_item_line->>'variantName',v_item_line->>'flavor',v_item_line->>'portionSize',v_item_line->>'sku',(v_item_line->>'quantity')::integer,(v_item_line->>'priceMinor')::bigint,(v_item_line->>'subtotalMinor')::bigint,v_allocation,(v_item_line->>'subtotalMinor')::bigint-v_allocation,(v_item_line->>'categoryId')::uuid,v_item_line->>'categoryName');
  end loop;
  for v_line in select value from jsonb_array_elements(v_consumptions) loop
    insert into public.order_item_consumptions(store_id,order_item_id,item_id,qty,base_unit_snapshot,unit_cost_snapshot,value_snapshot,movement_id)
      values(p_store_id,(v_line->>'orderItemId')::uuid,(v_line->>'itemId')::uuid,(v_line->>'qty')::numeric,v_line->>'unit',(v_line->>'unitCost')::numeric,(v_line->>'value')::numeric,(v_line->>'movementId')::uuid);
  end loop;
  insert into public.order_costs(store_id,order_id,cogs) values(p_store_id,v_order,v_cost);
  insert into public.payments(store_id,order_id,method,amount_minor,cash_tendered_minor,change_minor,external_reference,actor)
    values(p_store_id,v_order,v_method,v_total,v_tendered,v_change,v_reference,auth.uid());
  if v_method='Cash' and v_total>0 then perform private.append_register_movement(p_store_id,v_shift.id,'cash_sale',v_total,'order',v_order,'Cash sale'); end if;
  return private.finish_request(p_store_id,'post_checkout',p_key,jsonb_build_object('id',v_order,'orderNo',v_order_no,'totalMinor',v_total,'changeMinor',v_change),'order',v_order,'Paid checkout');
exception when invalid_text_representation or numeric_value_out_of_range then raise exception using errcode='22023',message='INVALID_CHECKOUT';
end $$;
revoke all on function public.post_checkout(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.post_checkout(uuid,uuid,jsonb) to authenticated;

create or replace function public.save_category(p_store_id uuid,p_key uuid,p_id uuid,p_version bigint,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old public.categories; r jsonb; position integer;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'save_category',p_key,jsonb_build_object('id',p_id,'version',p_version,'input',p_input));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'catalog',0));
  select * into old from public.categories where id=p_id for update;
  if found and old.store_id<>p_store_id then raise exception using errcode='42501',message='CATEGORY_NOT_FOUND'; end if;
  if coalesce(old.version,0) is distinct from p_version then raise exception 'STALE_CATALOG'; end if;
  position:=coalesce((p_input->>'sortOrder')::integer,old.sort_order,0);
  if position not between 0 and 9999 then raise exception using errcode='22023',message='INVALID_CATEGORY_ORDER'; end if;
  insert into public.categories(id,store_id,name,active,sort_order) values(p_id,p_store_id,btrim(p_input->>'name'),(p_input->>'active')::boolean,position)
  on conflict(id) do update set name=excluded.name,active=excluded.active,sort_order=excluded.sort_order,version=categories.version+1,updated_at=now() where categories.store_id=p_store_id;
  if not found then raise exception using errcode='42501',message='CATEGORY_NOT_FOUND'; end if;
  return private.finish_request(p_store_id,'save_category',p_key,jsonb_build_object('id',p_id,'before',to_jsonb(old),'after',(select to_jsonb(v) from public.categories v where v.store_id=p_store_id and v.id=p_id)),'category',p_id,'Save category');
end $$;
