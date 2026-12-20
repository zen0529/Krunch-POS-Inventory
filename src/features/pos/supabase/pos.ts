import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { commandResult, CommandError } from '@/lib/command';
import type { PendingCheckout } from '../utils/checkout';

export async function readPosCatalog(
  storeId: string,
  search: string,
  categoryId: string,
  page: number,
  signal: AbortSignal,
) {
  let query = supabase
    .rpc('pos_catalog', { p_store_id: storeId }, { count: 'exact' })
    .select('*');
  if (categoryId) query = query.eq('category_id', categoryId);
  if (search)
    query = query.ilike(
      'product_name',
      `%${search.replace(/[%_\\]/g, '\\$&')}%`,
    );
  const { data, error, count } = await query
    .order('product_name')
    .order('variant_id')
    .range(page * 24, page * 24 + 23)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return {
    rows: data.map((row) => ({
      ...row,
      imageUrl: row.image_path
        ? supabase.storage.from('product-images').getPublicUrl(row.image_path)
            .data.publicUrl
        : null,
    })),
    total: count ?? 0,
  };
}
const resultSchema = z.object({
  id: z.uuid(),
  orderNo: z.number().int(),
  totalMinor: z.number().int(),
  changeMinor: z.number().int(),
});
export async function postCheckout(pending: PendingCheckout) {
  const result = await commandResult(
    supabase.rpc('post_checkout', {
      p_store_id: pending.storeId,
      p_key: pending.key,
      p_input: pending.input,
    }),
  );
  const parsed = resultSchema.safeParse(result);
  if (!parsed.success)
    throw new CommandError(
      'The sale response could not be verified. Retry the saved request.',
      true,
    );
  return parsed.data;
}
