import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { CommandError } from '@/lib/command';
import { useRecoverableAction } from './use-recoverable-action';
const schema = z.object({ key: z.uuid(), amount: z.string() });
beforeEach(() => sessionStorage.clear());
it('restores a lost-response key after remount and preserves it after authorization failure', async () => {
  const execute = vi
    .fn()
    .mockRejectedValueOnce(new CommandError('Lost response', true))
    .mockRejectedValueOnce(new CommandError('Revoked', false, '42501'))
    .mockResolvedValue({ id: 'same-record' });
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const request = { key: crypto.randomUUID(), amount: '10' };
  const options = {
    storageKey: 'refund-test',
    schema,
    execute,
    invalidate: async () => {},
  };
  const first = renderHook(() => useRecoverableAction(options), { wrapper });
  act(() => first.result.current.mutate(request));
  await waitFor(() => expect(first.result.current.error).toBeTruthy());
  first.unmount();
  const restored = renderHook(() => useRecoverableAction(options), { wrapper });
  expect(restored.result.current.pending).toEqual(request);
  act(() => restored.result.current.retry());
  await waitFor(() =>
    expect(restored.result.current.error?.message).toBe('Revoked'),
  );
  expect(restored.result.current.pending).toEqual(request);
  act(() => restored.result.current.retry());
  await waitFor(() => expect(restored.result.current.pending).toBeNull());
  expect(sessionStorage.getItem('refund-test')).toBeNull();
  expect(execute.mock.calls.map(([input]) => input.key)).toEqual([
    request.key,
    request.key,
    request.key,
  ]);
});
