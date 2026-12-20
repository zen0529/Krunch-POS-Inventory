import { QueryClient } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import { inventoryKey, invalidateInventory } from './inventory';
import type { StoreAccess } from '@/features/auth';

it('refreshes receipt reversal eligibility after a subsequent stock movement', async () => {
  const client = new QueryClient();
  const access: StoreAccess = {
    storeId: 'store-a',
    userId: 'owner-a',
    role: 'owner',
    storeName: 'A',
  };
  const receiptKey = [
    'purchases',
    access.storeId,
    access.userId,
    access.role,
    'detail',
    'receipt',
  ];
  client.setQueryData(receiptKey, { eligibleForReversal: true });
  await invalidateInventory(client, access);
  expect(client.getQueryState(receiptKey)?.isInvalidated).toBe(true);
  client.clear();
});

it('invalidates stock dependents while isolating other stores and access projections', async () => {
  const client = new QueryClient();
  const access: StoreAccess = {
    storeId: 'store-a',
    userId: 'owner-a',
    role: 'owner',
    storeName: 'A',
  };
  for (const domain of ['inventory', 'recipes', 'pos', 'dashboard', 'reports'])
    client.setQueryData(
      [domain, access.storeId, access.userId, access.role, 'list'],
      [],
    );
  const other = inventoryKey({ ...access, storeId: 'store-b' });
  const cashier = inventoryKey({
    ...access,
    role: 'cashier',
    userId: 'cashier-a',
  });
  client.setQueryData(other, []);
  client.setQueryData(cashier, []);
  await invalidateInventory(client, access);
  expect(
    client.getQueryState([...inventoryKey(access), 'list'])?.isInvalidated,
  ).toBe(true);
  expect(
    client.getQueryState([
      'recipes',
      access.storeId,
      access.userId,
      access.role,
      'list',
    ])?.isInvalidated,
  ).toBe(true);
  expect(client.getQueryState(other)?.isInvalidated).toBe(false);
  expect(client.getQueryState(cashier)?.isInvalidated).toBe(false);
  client.clear();
});
