import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import type { SupplierInput } from '../schemas';
import { supplierRecordSchema } from '../schemas';

export async function readSuppliers(
  storeId: string,
  search: string,
  page: number,
  active: boolean,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .from('supplier_balances')
    .select('*', { count: 'exact' })
    .eq('store_id', storeId)
    .eq('active', active)
    .ilike('name', `%${search.replace(/[%_]/g, '')}%`)
    .order('name')
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return {
    rows: data.map((row) => supplierRecordSchema.parse(row)),
    total: count ?? 0,
  };
}
export function saveSupplier(input: {
  storeId: string;
  supplierId: string;
  supplier: SupplierInput;
}) {
  return commandResult(
    supabase.rpc('save_supplier', {
      p_store_id: input.storeId,
      p_supplier_id: input.supplierId,
      p_input: input.supplier,
    }),
  );
}
