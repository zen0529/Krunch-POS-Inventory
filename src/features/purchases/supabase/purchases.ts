import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import type { PurchaseInput, PaymentInput } from '../schemas';
import type { PurchaseFilters } from '../types';

export async function readPurchases(
  storeId: string,
  filters: PurchaseFilters,
  signal: AbortSignal,
) {
  let query = supabase
    .rpc(
      'purchase_list',
      { p_store_id: storeId, p_search: filters.search },
      { count: 'exact' },
    )
    .select('*,suppliers(name)')
    .eq('store_id', storeId);
  if (filters.supplierId) query = query.eq('supplier_id', filters.supplierId);
  if (filters.from) query = query.gte('receipt_date', filters.from);
  if (filters.through) query = query.lte('receipt_date', filters.through);
  if (filters.status === 'outstanding')
    query = query.eq('status', 'posted').gt('outstanding_minor', 0);
  else if (filters.status) query = query.eq('status', filters.status);
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range(filters.page * 20, filters.page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readPurchase(
  storeId: string,
  purchaseId: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('purchase_balances')
    .select(
      '*,suppliers(name),purchase_items(*,inventory_items(name,base_unit),purchase_returns(count)),supplier_payments(count)',
    )
    .eq('store_id', storeId)
    .eq('id', purchaseId)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  return {
    ...data,
    paymentCount: data.supplier_payments[0]?.count ?? 0,
    returnCount: data.purchase_items.reduce(
      (sum, line) => sum + (line.purchase_returns[0]?.count ?? 0),
      0,
    ),
  };
}
export function savePurchase(input: {
  storeId: string;
  purchaseId: string;
  version: number;
  purchase: PurchaseInput;
}) {
  return commandResult(
    supabase.rpc('save_purchase', {
      p_store_id: input.storeId,
      p_purchase_id: input.purchaseId,
      p_version: input.version,
      p_input: input.purchase,
    }),
  );
}
export function postPurchase(input: {
  storeId: string;
  key: string;
  purchaseId: string;
  version: number;
  amount: string;
  method: string;
}) {
  return commandResult(
    supabase.rpc('post_purchase', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_purchase_id: input.purchaseId,
      p_version: input.version,
      p_payment: input.amount,
      p_method: input.method,
    }),
  );
}
export function recordPayment(input: {
  storeId: string;
  key: string;
  purchaseId: string;
  payment: PaymentInput;
}) {
  return commandResult(
    supabase.rpc('record_supplier_payment', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_purchase_id: input.purchaseId,
      p_input: input.payment,
    }),
  );
}
export function returnPurchase(input: {
  storeId: string;
  key: string;
  purchaseId: string;
  itemId: string;
  quantity: string;
  reason: string;
}) {
  return commandResult(
    supabase.rpc('return_purchase', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_purchase_id: input.purchaseId,
      p_item_id: input.itemId,
      p_quantity: input.quantity,
      p_reason: input.reason,
    }),
  );
}
export function reversePurchase(input: {
  storeId: string;
  key: string;
  purchaseId: string;
  reason: string;
}) {
  return commandResult(
    supabase.rpc('reverse_purchase', {
      p_store_id: input.storeId,
      p_key: input.key,
      p_purchase_id: input.purchaseId,
      p_reason: input.reason,
    }),
  );
}
export async function readSupplierPayments(
  storeId: string,
  purchaseId: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .from('supplier_payments')
    .select('*', { count: 'exact' })
    .eq('store_id', storeId)
    .eq('purchase_id', purchaseId)
    .order('posted_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readPurchaseReturns(
  storeId: string,
  purchaseId: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .from('purchase_returns')
    .select('*,purchase_items(inventory_items(name,base_unit))', {
      count: 'exact',
    })
    .eq('store_id', storeId)
    .eq('purchase_id', purchaseId)
    .order('posted_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
