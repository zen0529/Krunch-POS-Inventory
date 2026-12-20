import { supabase } from '@/lib/supabase';
import { manilaDateRange } from '@/lib/business-date';
import type { OrderFilters } from '../types';
import { commandResult } from '@/lib/command';
import { receiptProfileSchema, storeLogoUrl } from '@/features/settings';
export async function readOrders(
  storeId: string,
  filters: OrderFilters,
  signal: AbortSignal,
) {
  const dates = manilaDateRange(filters.from, filters.through);
  let query = supabase
    .from('order_financials')
    .select(
      '*,payments!inner(method),store_memberships!orders_store_id_actor_fkey(profiles(display_name))',
      { count: 'exact' },
    )
    .eq('store_id', storeId);
  if (dates.from) query = query.gte('paid_at', dates.from);
  if (dates.to) query = query.lt('paid_at', dates.to);
  if (filters.number) {
    if (!/^\d{1,15}$/.test(filters.number))
      throw new Error('Enter a numeric order number.');
    query = query.eq('order_no', Number(filters.number));
  }
  if (filters.method) query = query.eq('payments.method', filters.method);
  if (filters.cashierId) query = query.eq('actor', filters.cashierId);
  if (filters.status) query = query.eq('financial_status', filters.status);
  const { data, error, count } = await query
    .order('paid_at', { ascending: false })
    .order('id')
    .range(filters.page * 20, filters.page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readOrder(
  storeId: string,
  id: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('orders')
    .select(
      '*,order_items(*),payments(*),store_memberships!orders_store_id_actor_fkey(profiles(display_name))',
    )
    .eq('store_id', storeId)
    .eq('id', id)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  const financial = await supabase
    .from('order_financials')
    .select('refunded_minor,financial_status')
    .eq('store_id', storeId)
    .eq('id', id)
    .abortSignal(signal)
    .single();
  if (financial.error) throw new Error(financial.error.message);
  const profile = receiptProfileSchema.safeParse(data.receipt_profile);
  return {
    ...data,
    financial: financial.data,
    receipt: profile.success
      ? { ...profile.data, logoUrl: storeLogoUrl(profile.data.logoPath) }
      : null,
  };
}
export async function readRefunds(
  storeId: string,
  orderId: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .from('order_refunds')
    .select('*', { count: 'exact' })
    .eq('store_id', storeId)
    .eq('order_id', orderId)
    .order('posted_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readReturnAvailability(
  storeId: string,
  orderId: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .from('order_return_availability')
    .select('*', { count: 'exact' })
    .eq('store_id', storeId)
    .eq('order_id', orderId)
    .order('order_item_id')
    .order('item_id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function postRefund(input: {
  storeId: string;
  key: string;
  orderId: string;
  amount: string;
  reason: string;
  confirmed: boolean;
  shiftId: string | null;
}) {
  return commandResult(
    supabase.rpc('post_order_refund', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_order_id: input.orderId,
      p_amount: input.amount,
      p_reason: input.reason,
      p_confirmed: input.confirmed,
      p_shift_id: input.shiftId ?? undefined,
    }),
  );
}
export async function postStockReturn(input: {
  storeId: string;
  key: string;
  orderItemId: string;
  itemId: string;
  quantity: string;
  reason: string;
  safeUnopened: boolean;
}) {
  return commandResult(
    supabase.rpc('post_order_stock_return', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_order_item_id: input.orderItemId,
      p_item_id: input.itemId,
      p_quantity: input.quantity,
      p_reason: input.reason,
      p_safe_unopened: input.safeUnopened,
    }),
  );
}
export async function readOrderCost(
  storeId: string,
  id: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('order_costs')
    .select('cogs')
    .eq('store_id', storeId)
    .eq('order_id', id)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  return data;
}
