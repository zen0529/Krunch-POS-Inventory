import { supabase } from '@/lib/supabase';
import { staffSchema } from '../schemas';
import type { z } from 'zod';

export async function readTeam(storeId: string, signal: AbortSignal) {
  const { data, error } = await supabase
    .from('store_memberships')
    .select('user_id, role, active, profiles(display_name)')
    .eq('store_id', storeId)
    .order('created_at')
    .abortSignal(signal);
  if (error)
    throw new Error(
      'Could not load team access. Retry after checking your connection.',
    );
  return data;
}
export async function configureStaff({
  storeId,
  ...input
}: z.infer<typeof staffSchema> & { storeId: string }) {
  const parsed = staffSchema.parse(input);
  const { error } = await supabase.rpc(
    input.role === 'kitchen' ? 'configure_kitchen' : 'configure_cashier',
    {
      p_store_id: storeId,
      p_user_id: parsed.userId,
      p_display_name: parsed.displayName,
      p_active: parsed.active,
      p_reason: parsed.reason,
    },
  );
  if (error) {
    const messages: Record<string, string> = {
      OWNER_REQUIRED: 'Owner access is required.',
      OWNER_MEMBERSHIP_PROTECTED: 'Owner membership cannot be changed here.',
      EXISTING_CONFIRMED_AUTH_USER_REQUIRED:
        'Create and confirm this account in Supabase Auth first.',
    };
    throw new Error(
      messages[error.message] ??
        'Could not confirm the access change. Refresh the team list before retrying.',
    );
  }
}
