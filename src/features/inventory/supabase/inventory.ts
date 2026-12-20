import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import { manilaDateRange } from '@/lib/business-date';
import { z } from 'zod';
import type { ItemInput, StockInput } from '../schemas';
import {
  inventoryPageSize,
  type InventoryFilters,
  type MovementFilters,
} from '../types';

export async function readInventory(
  storeId: string,
  filters: InventoryFilters,
  signal: AbortSignal,
) {
  let request = supabase
    .rpc(
      'inventory_list',
      { p_store_id: storeId, p_status: filters.status },
      { count: 'exact' },
    )
    .select('*,inventory_balances!inner(*)')
    .eq('active', filters.active);
  if (filters.search.trim())
    request = request.ilike(
      'name',
      `%${filters.search.trim().replace(/[%_]/g, '')}%`,
    );
  if (filters.type) request = request.eq('type', filters.type);
  const { data, error, count } = await request
    .order(filters.sort, { ascending: filters.ascending })
    .order('id')
    .range(
      filters.page * inventoryPageSize,
      (filters.page + 1) * inventoryPageSize - 1,
    )
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readItem(
  storeId: string,
  itemId: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*,inventory_balances!inner(*),item_unit_conversions(*)')
    .eq('store_id', storeId)
    .eq('id', itemId)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  return data;
}
export async function readItemRecipeUsage(
  storeId: string,
  itemId: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .rpc(
      'item_recipe_usage',
      { p_store_id: storeId, p_item_id: itemId },
      { count: 'exact' },
    )
    .select('*')
    .order('created_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readMovements(
  storeId: string,
  itemId: string,
  filters: MovementFilters,
  signal: AbortSignal,
) {
  const range = manilaDateRange(filters.from, filters.through);
  let request = supabase
    .from('inventory_movements')
    .select('*', { count: 'exact' })
    .eq('store_id', storeId)
    .eq('item_id', itemId);
  if (range.from) request = request.gte('posted_at', range.from);
  if (range.to) request = request.lt('posted_at', range.to);
  if (filters.kind) request = request.eq('movement_type', filters.kind);
  const { data, error, count } = await request
    .order('posted_at', { ascending: false })
    .order('id')
    .range(filters.page * 20, filters.page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
const exportedMovement = z.object({
  posted_at: z.string(),
  movement_type: z.string(),
  signed_qty: z.string().regex(/^-?\d+(\.\d+)?$/),
  signed_value: z.string().regex(/^-?\d+(\.\d+)?$/),
  reason: z.string(),
});
export async function exportMovements(input: {
  storeId: string;
  itemId: string;
  filters: MovementFilters;
}) {
  const range = manilaDateRange(input.filters.from, input.filters.through);
  const { data, error } = await supabase.rpc('export_inventory_movements', {
    p_store_id: input.storeId,
    p_item_id: input.itemId,
    p_from: range.from,
    p_to: range.to,
    p_kind: input.filters.kind,
  });
  if (error) throw new Error(error.message);
  return z.array(exportedMovement).parse(data);
}
export async function saveItem(input: {
  storeId: string;
  itemId: string;
  item: ItemInput;
}) {
  return commandResult(
    supabase.rpc('save_inventory_item', {
      p_store_id: input.storeId,
      p_item_id: input.itemId,
      p_input: input.item,
    }),
  );
}
export async function postStock(input: {
  storeId: string;
  key: string;
  itemId: string;
  stock: StockInput;
}) {
  return commandResult(
    supabase.rpc('post_stock', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_input: { ...input.stock, itemId: input.itemId },
    }),
  );
}
export async function startCount(input: {
  storeId: string;
  countId: string;
  itemId: string;
  reason: string;
}) {
  return commandResult(
    supabase.rpc('start_stock_count', {
      p_store_id: input.storeId,
      p_count_id: input.countId,
      p_item_ids: [input.itemId],
      p_reason: input.reason,
    }),
  );
}
export async function readCount(
  storeId: string,
  countId: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('stock_count_items')
    .select('*')
    .eq('store_id', storeId)
    .eq('count_id', countId)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  return data;
}
export async function postCount(input: {
  storeId: string;
  key: string;
  countId: string;
  itemId: string;
  quantity: string;
  value: string;
  zeroAcknowledged: boolean;
}) {
  return commandResult(
    supabase.rpc('post_stock_count', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_count_id: input.countId,
      p_lines: [
        {
          itemId: input.itemId,
          quantity: input.quantity,
          value: input.value,
          zeroAcknowledged: input.zeroAcknowledged,
        },
      ],
    }),
  );
}
