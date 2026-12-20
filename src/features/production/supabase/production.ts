import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import { manilaDateRange } from '@/lib/business-date';
import type { BatchInput } from '../schemas';
export async function readProductionRecipes(
  storeId: string,
  signal: AbortSignal,
) {
  const rows = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase
      .from('recipes')
      .select('id,name,version,output_unit_snapshot')
      .eq('store_id', storeId)
      .eq('kind', 'production')
      .eq('status', 'active')
      .order('name')
      .order('id')
      .range(page * 500, page * 500 + 499)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
export async function readBatches(
  storeId: string,
  page: number,
  from: string,
  through: string,
  signal: AbortSignal,
) {
  const dates = manilaDateRange(from, through);
  let request = supabase
    .from('production_batches')
    .select(
      '*,inventory_items:inventory_items!production_batches_store_id_output_item_id_fkey(name),store_memberships(profiles(display_name)),production_batch_inputs(*,inventory_items(name))',
      { count: 'exact' },
    )
    .eq('store_id', storeId);
  if (dates.from) request = request.gte('posted_at', dates.from);
  if (dates.to) request = request.lt('posted_at', dates.to);
  const { data, error, count } = await request
    .order('posted_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export function postBatch(value: {
  storeId: string;
  key: string;
  input: BatchInput;
}) {
  return commandResult(
    supabase.rpc('post_production_batch', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_input: value.input,
    }),
  );
}
