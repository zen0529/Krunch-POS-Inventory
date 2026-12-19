import { expect, it } from 'vitest';
import { createQueryClient, clearAccessCache } from './query-client';

it('removes owner data and mutations on access change, and isolates clients', () => {
  const owner = createQueryClient();
  const cashier = createQueryClient();
  owner.setQueryData(['owner', 'financial'], { balance: 100 });
  expect(cashier.getQueryData(['owner', 'financial'])).toBeUndefined();
  clearAccessCache(owner);
  expect(owner.getQueryCache().getAll()).toHaveLength(0);
  expect(owner.getMutationCache().getAll()).toHaveLength(0);
});

it('cancels pending owner reads so late results cannot repopulate a cleared session', async () => {
  const client = createQueryClient();
  let finish!: (value: string) => void;
  const pending = client.fetchQuery({
    queryKey: ['owner', 'pending'],
    queryFn: () =>
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
  });
  const result = pending.catch(() => undefined);
  clearAccessCache(client);
  finish('private owner data');
  await result;
  expect(client.getQueryData(['owner', 'pending'])).toBeUndefined();
});
