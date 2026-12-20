import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { commandResult } from '@/lib/command';
import type { closingSchema, movementSchema } from '../schemas';
export async function readOwnShift(
  storeId: string,
  userId: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('register_summary')
    .select('*')
    .eq('store_id', storeId)
    .eq('cashier_id', userId)
    .eq('status', 'open')
    .abortSignal(signal)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
export async function readShifts(
  storeId: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .from('register_summary')
    .select('*,store_memberships(profiles(display_name))', { count: 'exact' })
    .eq('store_id', storeId)
    .order('opened_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function readShift(
  storeId: string,
  id: string,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .from('register_summary')
    .select('*,store_memberships(profiles(display_name))')
    .eq('store_id', storeId)
    .eq('id', id)
    .abortSignal(signal)
    .single();
  if (error) throw new Error(error.message);
  return data;
}
export async function readRegisterMovements(
  storeId: string,
  shiftId: string,
  page: number,
  signal: AbortSignal,
) {
  const { data, error, count } = await supabase
    .from('register_movements')
    .select('*', { count: 'exact' })
    .eq('store_id', storeId)
    .eq('shift_id', shiftId)
    .order('posted_at', { ascending: false })
    .order('id')
    .range(page * 20, page * 20 + 19)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
export async function openShift(value: {
  storeId: string;
  key: string;
  opening: string;
}) {
  return z.object({ id: z.uuid() }).parse(
    await commandResult(
      supabase.rpc('open_shift', {
        p_store_id: value.storeId,
        p_key: value.key,
        p_opening: value.opening,
      }),
    ),
  );
}
export function closeShift(
  value: z.infer<typeof closingSchema> & {
    storeId: string;
    key: string;
    shiftId: string;
  },
) {
  return commandResult(
    supabase.rpc('close_shift', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_shift_id: value.shiftId,
      p_counted: value.counted,
      p_note: value.note,
    }),
  );
}
export function postRegisterMovement(
  value: z.infer<typeof movementSchema> & {
    storeId: string;
    key: string;
    shiftId: string;
  },
) {
  return commandResult(
    supabase.rpc('post_register_movement', {
      p_store_id: value.storeId,
      p_key: value.key,
      p_shift_id: value.shiftId,
      p_kind: value.kind,
      p_amount: value.amount,
      p_reason: value.reason,
    }),
  );
}

export async function readOpenDrawers(storeId: string, signal: AbortSignal) {
  const rows = [];
  for (let page = 0; ; page++) {
    const { data, error } = await supabase
      .from('register_summary')
      .select(
        'id,document_no,current_expected_minor,store_memberships(profiles(display_name))',
      )
      .eq('store_id', storeId)
      .eq('status', 'open')
      .order('id')
      .range(page * 500, page * 500 + 499)
      .abortSignal(signal);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}
