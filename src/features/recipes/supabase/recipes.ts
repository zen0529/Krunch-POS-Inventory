import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import type { RecipeInput } from '../schemas';

export async function readRecipes(
  storeId: string,
  search: string,
  status: string,
  page: number,
  signal: AbortSignal,
) {
  let request = supabase
    .from('recipes')
    .select(
      '*,product_variants(name,price_minor,flavor),inventory_items:inventory_items!recipes_store_id_output_item_id_fkey(name)',
      { count: 'exact' },
    )
    .eq('store_id', storeId)
    .ilike('name', `%${search.replace(/[%_]/g, '')}%`);
  if (status) request = request.eq('status', status);
  const { data, error, count } = await request
    .order('created_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readRecipe(
  storeId: string,
  id: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('recipes')
    .select(
      '*,product_variants(name,price_minor,flavor),inventory_items:inventory_items!recipes_store_id_output_item_id_fkey(name),lines:recipe_line_costs(*)',
    )
    .eq('store_id', storeId)
    .eq('id', id)
    .abortSignal(signal)
    .order('input_item_id', { referencedTable: 'lines' })
    .single();
  if (error) throw new Error(error.message);
  return data;
}
export async function readRecipeChoices(storeId: string, signal: AbortSignal) {
  const items = [];
  const variants = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase
      .from('inventory_items')
      .select(
        'id,name,type,base_unit,item_unit_conversions(label,factor_to_base_unit)',
      )
      .eq('store_id', storeId)
      .eq('active', true)
      .order('name')
      .order('id')
      .range(page * 500, page * 500 + 499)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    items.push(...data);
    if (data.length < 500) break;
  }
  for (let page = 0; ; page++) {
    const { data, error } = await supabase
      .from('product_variants')
      .select(
        'id,name,flavor,products!inner(name,active,categories!inner(active))',
      )
      .eq('store_id', storeId)
      .eq('active', true)
      .eq('products.active', true)
      .eq('products.categories.active', true)
      .order('name')
      .order('id')
      .range(page * 500, page * 500 + 499)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    variants.push(...data);
    if (data.length < 500) break;
  }
  return { items, variants };
}
export function saveRecipe(value: {
  storeId: string;
  key: string;
  id: string;
  revision: number;
  input: RecipeInput;
}) {
  return commandResult(
    supabase.rpc('save_recipe', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_id: value.id,
      p_revision: value.revision,
      p_input: value.input,
    }),
  );
}
export function activateRecipe(value: {
  storeId: string;
  key: string;
  id: string;
  revision: number;
}) {
  return commandResult(
    supabase.rpc('activate_recipe', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_id: value.id,
      p_revision: value.revision,
    }),
  );
}
export function retireRecipe(value: {
  storeId: string;
  key: string;
  id: string;
  reason: string;
}) {
  return commandResult(
    supabase.rpc('retire_recipe', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_id: value.id,
      p_reason: value.reason,
    }),
  );
}
