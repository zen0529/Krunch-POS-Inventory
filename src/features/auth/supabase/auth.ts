import { supabase } from '@/lib/supabase';
import type { StoreAccess } from '../types';

export async function signIn(input: { email: string; password: string }) {
  const { error } = await supabase.auth.signInWithPassword(input);
  if (error)
    throw new Error('Sign-in failed. Check your credentials and connection.');
}
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error('Sign-out failed. Please retry.');
}
export async function requestReset(input: { email: string }) {
  const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
    redirectTo: `${window.location.origin}/auth/reset-password`,
  });
  if (error) throw new Error('Could not send a reset link. Please retry.');
}
export async function updatePassword(input: { password: string }) {
  const { error } = await supabase.auth.updateUser(input);
  if (error)
    throw new Error(
      'Could not update your password. Request a fresh reset link and retry.',
    );
}
export async function readAccess(
  userId: string,
  signal?: AbortSignal,
): Promise<StoreAccess | null> {
  const query = supabase
    .from('store_memberships')
    .select('store_id, user_id, role, stores(name)')
    .eq('user_id', userId)
    .eq('active', true);
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error?.code === '42501') return null;
  if (error)
    throw new Error(
      'Could not verify store access. Check your connection and retry.',
    );
  if (data.length !== 1) return null;
  const row = data[0];
  if (row.role !== 'owner' && row.role !== 'cashier' && row.role !== 'kitchen')
    return null;
  return {
    storeId: row.store_id,
    userId: row.user_id,
    role: row.role,
    storeName: row.stores.name,
  };
}
