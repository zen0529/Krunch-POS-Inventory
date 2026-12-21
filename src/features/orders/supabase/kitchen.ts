import { z } from 'zod';
import { supabase } from '@/lib/supabase';

const kitchenItemSchema = z.object({
  id: z.uuid(),
  product_name: z.string(),
  variant_name: z.string(),
  flavor: z.string(),
  portion_size: z.string(),
  quantity: z.number().int().positive(),
});
const kitchenOrderSchema = z.object({
  id: z.uuid(),
  order_no: z.number().int(),
  paid_at: z.string(),
  order_type: z.enum(['pickup', 'delivery', 'dine-in']),
  notes: z.string(),
  financial_status: z.enum(['paid', 'refunded', 'partially_refunded']),
  items: z.array(kitchenItemSchema),
});
const boardSchema = z.object({
  rows: z.array(kitchenOrderSchema),
  total: z.number().int().nonnegative(),
});
export type KitchenOrder = z.infer<typeof kitchenOrderSchema>;
export class KitchenAccessError extends Error {}
export async function readKitchenOrders(
  storeId: string,
  date: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .rpc('kitchen_orders', {
      p_store_id: storeId,
      p_date: date,
      p_page: page,
      p_page_size: 20,
    })
    .abortSignal(signal);
  if (error) {
    if (error.code === '42501')
      throw new KitchenAccessError(
        'Kitchen access is unavailable. Ask the owner to review your membership.',
      );
    throw new Error(
      'Could not refresh kitchen orders. Check your connection and retry.',
    );
  }
  return boardSchema.parse(data);
}
