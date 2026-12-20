import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import { manilaDateRange } from '@/lib/business-date';
import { validateImageFile } from '@/lib/image';
import type { z } from 'zod';
import type {
  expenseRequestSchema,
  reversalRequestSchema,
  expenseCategorySchema,
} from '../schemas';
import type { ExpenseFilters } from '../types';
export function saveExpenseCategory(value: {
  storeId: string;
  key: string;
  id: string;
  version: number;
  input: z.infer<typeof expenseCategorySchema>;
}) {
  return commandResult(
    supabase.rpc('save_expense_category', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_id: value.id,
      p_version: value.version,
      p_input: value.input,
    }),
  );
}
export async function readExpenseCategories(
  storeId: string,
  signal: AbortSignal,
) {
  const rows = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase
      .from('expense_categories')
      .select('*')
      .eq('store_id', storeId)
      .order('name')
      .order('id')
      .range(page * 500, page * 500 + 499)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
export async function readExpenses(
  storeId: string,
  filters: ExpenseFilters,
  signal: AbortSignal,
) {
  const dates = manilaDateRange(filters.from, filters.through);
  let query = supabase
    .from('expense_summary')
    .select('*', { count: 'exact' })
    .eq('store_id', storeId)
    .ilike('description', `%${filters.search.replace(/[%_]/g, '')}%`);
  if (dates.from) query = query.gte('paid_at', dates.from);
  if (dates.to) query = query.lt('paid_at', dates.to);
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId);
  if (filters.method) query = query.eq('payment_method', filters.method);
  if (filters.classification)
    query = query.eq('classification', filters.classification);
  if (filters.status) query = query.eq('status', filters.status);
  const { data, error, count } = await query
    .order('paid_at', { ascending: false })
    .order('id')
    .range(filters.page * 20, filters.page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readExpense(
  storeId: string,
  id: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('expense_summary')
    .select('*')
    .eq('store_id', storeId)
    .eq('id', id)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  return data;
}
export async function postExpense(
  request: z.infer<typeof expenseRequestSchema>,
) {
  return commandResult(
    supabase.rpc('post_expense', {
      p_store_id: request.storeId,
      p_key: request.key,
      p_expense_id: request.id,
      p_input: request.input,
    }),
  );
}
export async function reverseExpense(
  request: z.infer<typeof reversalRequestSchema>,
) {
  return commandResult(
    supabase.rpc('reverse_expense', {
      p_store_id: request.storeId,
      p_key: request.key,
      p_expense_id: request.expenseId,
      p_reason: request.reason,
      p_confirmed: request.confirmed,
      p_shift_id: request.shiftId ?? undefined,
    }),
  );
}
export async function uploadReceipt({
  storeId,
  expenseId,
  file,
}: {
  storeId: string;
  expenseId: string;
  file: File;
}) {
  if (file.size <= 0 || file.size > 5 * 1024 * 1024)
    throw new Error('Choose a receipt up to 5 MB.');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  let extension: string;
  if (file.type === 'application/pdf') {
    if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-')
      throw new Error('Choose a valid PDF receipt.');
    extension = 'pdf';
  } else {
    extension = await validateImageFile(file);
  }
  const path = `${storeId}/${expenseId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from('expense-receipts')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}
export async function receiptDownload(path: string) {
  const { data, error } = await supabase.storage
    .from('expense-receipts')
    .createSignedUrl(path, 60, { download: true });
  if (error) throw new Error(error.message);
  return data.signedUrl;
}
