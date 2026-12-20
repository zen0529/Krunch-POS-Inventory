create table public.recipes (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  kind text not null check(kind in ('sale','production')),
  target_variant_id uuid,
  output_item_id uuid,
  name text not null check(length(btrim(name)) between 1 and 120),
  yield_base_qty numeric(20,6) not null check(yield_base_qty>0),
  output_unit_snapshot text not null,
  revision bigint not null default 1,
  version bigint not null default 0,
  status text not null default 'draft' check(status in ('draft','active','retired')),
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  unique(store_id,id),
  foreign key(store_id,target_variant_id) references public.product_variants(store_id,id),
  foreign key(store_id,output_item_id) references public.inventory_items(store_id,id),
  check((kind='sale' and target_variant_id is not null and output_item_id is null and output_unit_snapshot='servings' and yield_base_qty=trunc(yield_base_qty)) or (kind='production' and output_item_id is not null and target_variant_id is null and output_unit_snapshot in ('g','mL','pcs'))),
  check(output_unit_snapshot<>'pcs' or yield_base_qty=trunc(yield_base_qty))
);
create unique index recipes_active_variant on public.recipes(store_id,target_variant_id) where status='active';
create unique index recipes_active_output on public.recipes(store_id,output_item_id) where status='active';
create index recipes_variant on public.recipes(store_id,target_variant_id);
create index recipes_output on public.recipes(store_id,output_item_id);
create table public.recipe_items (
  store_id uuid not null,
  recipe_id uuid not null,
  input_item_id uuid not null,
  entered_qty numeric(20,6) not null check(entered_qty>0),
  entered_unit text not null,
  conversion_snapshot numeric(20,6) not null check(conversion_snapshot>0),
  base_qty numeric(20,6) not null check(base_qty>0),
  base_unit_snapshot text not null check(base_unit_snapshot in ('g','mL','pcs')),
  primary key(store_id,recipe_id,input_item_id),
  foreign key(store_id,recipe_id) references public.recipes(store_id,id),
  foreign key(store_id,input_item_id) references public.inventory_items(store_id,id)
);
create index recipe_items_input on public.recipe_items(store_id,input_item_id);
create table public.production_batches (
  id uuid primary key,
  store_id uuid not null references public.stores(id),
  document_no bigint generated always as identity,
  recipe_id uuid not null,
  recipe_version bigint not null,
  output_item_id uuid not null,
  output_unit_snapshot text not null,
  planned_qty numeric(20,6) not null check(planned_qty>0),
  actual_yield_qty numeric(20,6) not null,
  actual_total_cost numeric(24,8) not null check(actual_total_cost>=0),
  output_movement_id uuid references public.inventory_movements(id),
  status text not null check(status in ('posted','failed')),
  reason text not null check(length(btrim(reason)) between 1 and 1000),
  actor uuid not null,
  posted_at timestamptz not null default now(),
  unique(store_id,id),
  foreign key(store_id,recipe_id) references public.recipes(store_id,id),
  foreign key(store_id,output_item_id) references public.inventory_items(store_id,id),
  foreign key(store_id,actor) references public.store_memberships(store_id,user_id),
  check((status='posted' and actual_yield_qty>0 and output_movement_id is not null) or (status='failed' and actual_yield_qty=0 and output_movement_id is null))
);
create index production_batches_recipe on public.production_batches(store_id,recipe_id);
create index production_batches_output on public.production_batches(store_id,output_item_id);
create index production_batches_actor on public.production_batches(store_id,actor);
create index production_batches_date on public.production_batches(store_id,posted_at desc,id);
create index production_batches_movement on public.production_batches(output_movement_id);
create table public.production_batch_inputs (
  store_id uuid not null,
  batch_id uuid not null,
  item_id uuid not null,
  base_unit_snapshot text not null,
  actual_qty numeric(20,6) not null check(actual_qty>0),
  cost_snapshot numeric(24,8) not null check(cost_snapshot>=0),
  movement_id uuid not null references public.inventory_movements(id),
  primary key(store_id,batch_id,item_id),
  foreign key(store_id,batch_id) references public.production_batches(store_id,id) deferrable initially deferred,
  foreign key(store_id,item_id) references public.inventory_items(store_id,id)
);
create index production_batch_inputs_item on public.production_batch_inputs(store_id,item_id);
create index production_batch_inputs_movement on public.production_batch_inputs(movement_id);
do $$ declare t text; begin
  foreach t in array array['recipes','recipe_items','production_batches','production_batch_inputs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy owner_read on public.%I for select to authenticated using(private.store_role(store_id)=%L)',t,'owner');
    execute format('create trigger no_truncate before truncate on public.%I for each statement execute function private.reject_history_change()',t);
  end loop;
  foreach t in array array['production_batches','production_batch_inputs'] loop
    execute format('create trigger immutable_history before update or delete on public.%I for each row execute function private.reject_history_change()',t);
  end loop;
end $$;
create function private.protect_recipe_history() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_table_name='recipes' then
    if old.status<>'draft' and (tg_op='DELETE' or to_jsonb(new)-'status' is distinct from to_jsonb(old)-'status' or old.status<>'active' or new.status<>'retired') then raise exception 'IMMUTABLE_RECIPE'; end if;
  else
    if exists(select 1 from public.recipes where store_id=old.store_id and id=old.recipe_id and status<>'draft') then raise exception 'IMMUTABLE_RECIPE'; end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger immutable_recipe before update or delete on public.recipes for each row execute function private.protect_recipe_history();
create trigger immutable_recipe_inputs before update or delete on public.recipe_items for each row execute function private.protect_recipe_history();
create function private.protect_recipe_item() returns trigger language plpgsql set search_path='' as $$
begin
  if (not new.active or new.base_unit<>old.base_unit or new.type<>old.type) and exists(
    select 1 from public.recipes r left join public.recipe_items i on i.store_id=r.store_id and i.recipe_id=r.id
    where r.store_id=old.store_id and r.status='active' and (r.output_item_id=old.id or i.input_item_id=old.id)
  ) then raise exception 'ACTIVE_RECIPE_USES_ITEM'; end if;
  return new;
end $$;
create trigger active_recipe_item_guard before update on public.inventory_items for each row execute function private.protect_recipe_item();

create function public.save_recipe(p_store_id uuid,p_key uuid,p_id uuid,p_revision bigint,p_input jsonb) returns jsonb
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
create function public.activate_recipe(p_store_id uuid,p_key uuid,p_id uuid,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare recipe public.recipes; r jsonb; next_version bigint;
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'activate_recipe',p_key,jsonb_build_object('id',p_id,'revision',p_revision));
  if r is not null then return r; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'recipes',0));
  select * into recipe from public.recipes where store_id=p_store_id and id=p_id for update;
  if not found or recipe.status<>'draft' or recipe.revision is distinct from p_revision then raise exception 'STALE_RECIPE'; end if;
  perform 1 from public.inventory_items where store_id=p_store_id and (id=recipe.output_item_id or id in(select input_item_id from public.recipe_items where store_id=p_store_id and recipe_id=p_id)) order by id for update;
  if not exists(select 1 from public.recipe_items where store_id=p_store_id and recipe_id=p_id) or exists(
    select 1 from public.recipe_items l join public.inventory_items i on i.store_id=l.store_id and i.id=l.input_item_id
    where l.store_id=p_store_id and l.recipe_id=p_id and (not i.active or i.base_unit<>l.base_unit_snapshot)
  ) then raise exception 'INVALID_RECIPE_INPUT'; end if;
  if recipe.kind='production' then
    perform 1 from public.inventory_items where store_id=p_store_id and id=recipe.output_item_id and active and type='prepared' and base_unit=recipe.output_unit_snapshot;
    if not found then raise exception 'PREPARED_ITEM_REQUIRED'; end if;
  else
    perform 1 from public.product_variants v join public.products p on p.store_id=v.store_id and p.id=v.product_id join public.categories c on c.store_id=p.store_id and c.id=p.category_id where v.store_id=p_store_id and v.id=recipe.target_variant_id and v.active and p.active and c.active;
    if not found then raise exception 'VARIANT_NOT_ACTIVE'; end if;
  end if;
  select coalesce(max(version),0)+1 into next_version from public.recipes where store_id=p_store_id and ((target_variant_id=recipe.target_variant_id) or (output_item_id=recipe.output_item_id));
  update public.recipes set status='retired' where store_id=p_store_id and status='active' and ((target_variant_id=recipe.target_variant_id) or (output_item_id=recipe.output_item_id));
  update public.recipes set status='active',version=next_version,activated_at=clock_timestamp() where id=p_id;
  if recipe.kind='production' and exists(
    with recursive reachable(item_id) as (
      select input_item_id from public.recipe_items where store_id=p_store_id and recipe_id=p_id
      union
      select l.input_item_id from reachable e join public.recipes p on p.store_id=p_store_id and p.output_item_id=e.item_id and p.status='active' join public.recipe_items l on l.store_id=p.store_id and l.recipe_id=p.id
    ) select 1 from reachable where item_id=recipe.output_item_id
  ) then raise exception 'CYCLIC_RECIPE'; end if;
  return private.finish_request(p_store_id,'activate_recipe',p_key,jsonb_build_object('id',p_id,'version',next_version),'recipe',p_id,'Activate immutable recipe version');
end $$;

create function public.post_production_batch(p_store_id uuid,p_key uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare recipe public.recipes; r jsonb; line jsonb; input_row public.recipe_items; planned numeric; actual numeric; quantity numeric; cost numeric(24,8); total numeric(24,8):=0; movement uuid; output_movement uuid; batch uuid:=gen_random_uuid(); state text:=p_input->>'status'; reason text:=btrim(p_input->>'reason');
begin
  perform private.require_owner(p_store_id);
  r:=private.claim_request(p_store_id,'post_production_batch',p_key,p_input);
  if r is not null then return r; end if;
  planned:=private.quantity(p_input->>'plannedQty'); actual:=private.quantity(p_input->>'actualYield');
  if planned<=0 or state is null or state not in ('posted','failed') or (state='posted' and actual<=0) or (state='failed' and actual<>0) or reason is null or length(reason) not between 1 and 1000 or jsonb_typeof(p_input->'inputs') is distinct from 'array' then raise exception using errcode='22023',message='INVALID_BATCH'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_store_id::text||'recipes',0));
  select * into recipe from public.recipes where store_id=p_store_id and id=(p_input->>'recipeId')::uuid and kind='production' and status='active' for share;
  if not found then raise exception 'RECIPE_NOT_ACTIVE'; end if;
  if recipe.output_unit_snapshot='pcs' and (planned<>trunc(planned) or actual<>trunc(actual)) then raise exception using errcode='22023',message='INVALID_QUANTITY'; end if;
  if jsonb_array_length(p_input->'inputs')<>(select count(*) from public.recipe_items where store_id=p_store_id and recipe_id=recipe.id) or exists(
    select 1 from jsonb_array_elements(p_input->'inputs') x left join public.recipe_items l on l.store_id=p_store_id and l.recipe_id=recipe.id and l.input_item_id=(x->>'itemId')::uuid group by l.input_item_id having l.input_item_id is null or count(*)<>1
  ) then raise exception using errcode='22023',message='INVALID_BATCH_INPUTS'; end if;
  perform 1 from public.inventory_items where store_id=p_store_id and (id=recipe.output_item_id or id in(select input_item_id from public.recipe_items where store_id=p_store_id and recipe_id=recipe.id)) order by id for update;
  for line in select value from jsonb_array_elements(p_input->'inputs') order by (value->>'itemId')::uuid loop
    select * into strict input_row from public.recipe_items where store_id=p_store_id and recipe_id=recipe.id and input_item_id=(line->>'itemId')::uuid;
    quantity:=private.quantity(line->>'quantity');
    movement:=private.move_stock(p_store_id,input_row.input_item_id,-quantity,null,case when state='failed' then 'wastage' else 'production_input' end,'production_batch',batch,reason);
    select -signed_value into cost from public.inventory_movements where id=movement;
    total:=total+cost;
    insert into public.production_batch_inputs(store_id,batch_id,item_id,base_unit_snapshot,actual_qty,cost_snapshot,movement_id)
      values(p_store_id,batch,input_row.input_item_id,input_row.base_unit_snapshot,quantity,cost,movement);
  end loop;
  if state='posted' then output_movement:=private.move_stock(p_store_id,recipe.output_item_id,actual,total,'production_output','production_batch',batch,reason); end if;
  insert into public.production_batches(id,store_id,recipe_id,recipe_version,output_item_id,output_unit_snapshot,planned_qty,actual_yield_qty,actual_total_cost,output_movement_id,status,reason,actor)
    values(batch,p_store_id,recipe.id,recipe.version,recipe.output_item_id,recipe.output_unit_snapshot,planned,actual,total,output_movement,state,reason,auth.uid());
  return private.finish_request(p_store_id,'post_production_batch',p_key,jsonb_build_object('id',batch,'cost',total::text),'production_batch',batch,reason);
end $$;

create view public.recipe_line_costs with(security_invoker=true) as
select l.*,i.name as item_name,i.active as item_active,b.qty as on_hand,
  exists(select 1 from public.inventory_movements m where m.store_id=l.store_id and m.item_id=l.input_item_id) as cost_known,
  case when b.qty>0 then b.inventory_value/b.qty else b.last_known_unit_cost end as unit_cost,
  l.base_qty*case when b.qty>0 then b.inventory_value/b.qty else b.last_known_unit_cost end as estimated_cost
from public.recipe_items l join public.inventory_items i on i.store_id=l.store_id and i.id=l.input_item_id join public.inventory_balances b on b.store_id=i.store_id and b.item_id=i.id;
revoke all on public.recipe_line_costs from public,anon,authenticated;
grant select on public.recipe_line_costs to authenticated;
revoke all on function private.protect_recipe_history(),private.protect_recipe_item() from public,anon,authenticated;
revoke all on function public.save_recipe(uuid,uuid,uuid,bigint,jsonb),public.activate_recipe(uuid,uuid,uuid,bigint),public.post_production_batch(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_recipe(uuid,uuid,uuid,bigint,jsonb),public.activate_recipe(uuid,uuid,uuid,bigint),public.post_production_batch(uuid,uuid,jsonb) to authenticated;
