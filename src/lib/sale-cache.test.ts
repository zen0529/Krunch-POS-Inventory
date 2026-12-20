import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { invalidateSales } from './sale-cache';
it('refreshes all sale/refund/return dependents without crossing an access boundary', async () => {
  const client = new QueryClient();
  const access = { storeId: 'store-a', userId: 'operator-a', role: 'owner' };
  const domains = [
    'orders',
    'inventory',
    'purchases',
    'recipes',
    'pos',
    'register',
    'dashboard',
    'reports',
  ];
  for (const domain of domains)
    client.setQueryData(
      [domain, access.storeId, access.userId, access.role, 'detail'],
      {},
    );
  const other = ['orders', 'store-a', 'cashier', 'cashier'];
  client.setQueryData(other, {});
  await invalidateSales(client, access);
  for (const domain of domains)
    expect(
      client.getQueryState([
        domain,
        access.storeId,
        access.userId,
        access.role,
        'detail',
      ])?.isInvalidated,
    ).toBe(true);
  expect(client.getQueryState(other)?.isInvalidated).toBe(false);
  client.clear();
});
