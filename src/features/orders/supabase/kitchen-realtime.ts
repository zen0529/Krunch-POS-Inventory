import { supabase } from '@/lib/supabase';
import type { StoreAccess } from '@/features/auth';
export type KitchenConnection = 'connecting' | 'live' | 'interrupted';

export function subscribeKitchenTickets(
  access: StoreAccess,
  onChange: (kind: 'insert' | 'catchup') => void,
  onStatus: (status: KitchenConnection) => void,
): () => void {
  let stopped = false;
  onStatus('connecting');
  const channel = supabase
    .channel(
      `kitchen:${access.storeId}:${access.userId}:${crypto.randomUUID()}`,
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'kitchen_tickets',
        filter: `store_id=eq.${access.storeId}`,
      },
      () => {
        if (!stopped) onChange('insert');
      },
    )
    .subscribe((status) => {
      if (stopped) return;
      onStatus(status === 'SUBSCRIBED' ? 'live' : 'interrupted');
      if (status === 'SUBSCRIBED') onChange('catchup');
    });
  return () => {
    stopped = true;
    void supabase.removeChannel(channel);
  };
}
