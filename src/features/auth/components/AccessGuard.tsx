import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { useSession } from '../hooks/session-context';
import { useSignOut } from '../hooks/use-auth-actions';
import { accessOptions } from '../tanstack/access';

export function AccessGuard() {
  const { session, loading, error } = useSession();
  if (loading)
    return (
      <p role="status" className="p-6">
        Restoring session…
      </p>
    );
  if (error)
    return (
      <p role="alert" className="p-6">
        {error}
      </p>
    );
  if (!session) return <Navigate to="/sign-in" replace />;
  return <StoreGuard userId={session.user.id} key={session.user.id} />;
}

function StoreGuard({ userId }: { userId: string }) {
  const location = useLocation();
  const query = useQuery(accessOptions(userId));
  const client = useQueryClient();
  const logout = useSignOut();
  const signature = query.data
    ? `${query.data.storeId}:${query.data.role}`
    : 'none';
  const previous = useRef(signature);
  useEffect(() => {
    if (previous.current !== signature) {
      void client.cancelQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      client.getMutationCache().clear();
      previous.current = signature;
    }
  }, [client, signature]);
  if (query.isPending)
    return (
      <p role="status" className="p-6">
        Checking store access…
      </p>
    );
  if (!query.data)
    return (
      <main className="mx-auto max-w-lg space-y-4 p-6">
        <h1 className="text-2xl font-semibold">Store access unavailable</h1>
        <p role={query.isError ? 'alert' : undefined}>
          {query.error?.message ??
            'Ask the owner to configure or reactivate your store membership.'}
        </p>
        <Button
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          Retry
        </Button>{' '}
        <Button
          variant="outline"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
        >
          Sign out
        </Button>
        {logout.error && <p role="alert">{logout.error.message}</p>}
      </main>
    );
  if (query.data.role === 'kitchen' && location.pathname !== '/kitchen')
    return <Navigate to="/kitchen" replace />;
  return (
    <>
      {query.isError && (
        <p role="alert" className="border-b border-border bg-surface p-3">
          Could not refresh access. Displayed data may be out of date; server
          operations still require authorization.
        </p>
      )}
      <span className="sr-only" role="status">
        {query.isFetching ? 'Refreshing access' : ''}
      </span>
      <Outlet context={query.data} key={signature} />
    </>
  );
}
