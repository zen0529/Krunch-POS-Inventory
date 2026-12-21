import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { StoreAccess } from '@/features/auth';
const fake = vi.hoisted(() => ({ subscribe: vi.fn(), stop: vi.fn() }));
vi.mock('../supabase/kitchen-realtime', () => ({
  subscribeKitchenTickets: fake.subscribe,
}));
vi.mock('../supabase/kitchen', () => ({
  readKitchenOrders: vi.fn(),
  KitchenAccessError: class extends Error {},
}));
import { useKitchenRealtime } from './use-kitchen-realtime';
const access: StoreAccess = {
  storeId: 'store',
  userId: 'operator',
  role: 'kitchen',
  storeName: 'Krunch',
};
afterEach(() => vi.useRealTimers());
it('cancels in-flight reads before catch-up, isolates cache keys and cleans up identity changes', async () => {
  const client = new QueryClient();
  const cancel = vi.spyOn(client, 'cancelQueries');
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const { result, rerender, unmount } = renderHook(
    ({ identity }) => useKitchenRealtime(identity),
    {
      initialProps: { identity: access },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  const notify = fake.subscribe.mock.calls.at(-1)![1] as () => void;
  const status = fake.subscribe.mock.calls.at(-1)![2] as (
    value: string,
  ) => void;
  act(() => {
    status('live');
    notify();
  });
  await waitFor(() =>
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['orders', 'store', 'operator', 'kitchen', 'kitchen'],
    }),
  );
  expect(cancel.mock.invocationCallOrder[0]).toBeLessThan(
    invalidate.mock.invocationCallOrder[0],
  );
  expect(result.current.status).toBe('live');
  act(() => window.dispatchEvent(new Event('offline')));
  expect(result.current.status).toBe('interrupted');
  rerender({ identity: { ...access, storeId: 'other' } });
  expect(fake.stop).toHaveBeenCalled();
  unmount();
  client.clear();
});
it('reconciles only while visible and online, and resumes on focus', async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const visibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockReturnValue('hidden');
  const { unmount } = renderHook(() => useKitchenRealtime(access), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(invalidate).not.toHaveBeenCalled();
  visibility.mockReturnValue('visible');
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(invalidate).toHaveBeenCalledOnce();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(invalidate).toHaveBeenCalledOnce();
  unmount();
  client.clear();
});
fake.subscribe.mockImplementation(() => fake.stop);
it('does not label subscription catch-up as a new order', () => {
  const client = new QueryClient();
  const { result, unmount } = renderHook(() => useKitchenRealtime(access), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  const notify = fake.subscribe.mock.calls.at(-1)![1] as (kind: string) => void;
  act(() => notify('catchup'));
  expect(result.current.arrival).toBe(0);
  act(() => notify('insert'));
  expect(result.current.arrival).toBe(1);
  unmount();
  client.clear();
});
