import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { clearAccessCache } from '@/lib/query-client';
import { SessionContext } from '../hooks/session-context';
import { accessKey } from '../tanstack/access';

export function SessionProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [state, setState] = useState<{
    session: Session | null;
    loading: boolean;
    error: string | null;
  }>({ session: null, loading: true, error: null });
  useEffect(() => {
    let identity: string | undefined;
    let revision = 0;
    let mounted = true;
    const apply = (session: Session | null) => {
      if (!mounted) return;
      if (identity !== session?.user.id) clearAccessCache(client);
      identity = session?.user.id;
      setState({ session, loading: false, error: null });
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      revision++;
      apply(session);
      if (
        session &&
        ['SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED'].includes(event)
      ) {
        queueMicrotask(() => {
          if (mounted)
            void client.invalidateQueries({
              queryKey: accessKey(session.user.id),
            });
        });
      }
    });
    const initialRevision = revision;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted || revision !== initialRevision) return;
      if (error)
        setState({
          session: null,
          loading: false,
          error: 'Could not restore your session. Reload and retry.',
        });
      else apply(data.session);
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
      clearAccessCache(client);
    };
  }, [client]);
  return <SessionContext value={state}>{children}</SessionContext>;
}
