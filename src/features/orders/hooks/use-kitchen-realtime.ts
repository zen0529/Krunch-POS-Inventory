import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  subscribeKitchenTickets,
  type KitchenConnection,
} from '../supabase/kitchen-realtime';
import { kitchenKey } from '../tanstack/kitchen';

export function useKitchenRealtime(access: StoreAccess) {
  const client = useQueryClient();
  const [status, setStatus] = useState<KitchenConnection>('connecting');
  const [arrival, setArrival] = useState(0);
  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      if (stopped || document.visibilityState === 'hidden' || !navigator.onLine)
        return;
      const queryKey = kitchenKey(access);
      await client.cancelQueries({ queryKey });
      if (!stopped) await client.invalidateQueries({ queryKey });
    };
    const stop = subscribeKitchenTickets(
      access,
      (kind) => {
        if (kind === 'insert') setArrival((value) => value + 1);
        void refresh();
      },
      setStatus,
    );
    const recover = () => {
      void refresh();
    };
    const offline = () => setStatus('interrupted');
    window.addEventListener('focus', recover);
    window.addEventListener('online', recover);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', recover);
    const interval = window.setInterval(recover, 30_000);
    return () => {
      stopped = true;
      stop();
      window.clearInterval(interval);
      window.removeEventListener('focus', recover);
      window.removeEventListener('online', recover);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', recover);
    };
  }, [client, access]);
  return { status, arrival };
}
