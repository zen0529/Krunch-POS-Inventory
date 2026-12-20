import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  usePostStock,
  usePostCount,
} from '@/features/inventory/hooks/use-inventory';
import {
  usePostPurchase,
  useRecordPayment,
  useReturnPurchase,
  useReversePurchase,
} from '@/features/purchases/hooks/use-purchases';
import { usePostBatch } from '@/features/production/hooks/use-production';
import {
  useOpenShift,
  useCloseShift,
  usePostRegisterMovement,
} from '@/features/register/hooks/use-register';
import { CommandError } from './command';
const execute = vi.hoisted(() => vi.fn());
vi.mock('@/features/inventory/supabase/inventory', () => ({
  postStock: execute,
  postCount: execute,
}));
vi.mock('@/features/purchases/supabase/purchases', () => ({
  postPurchase: execute,
  recordPayment: execute,
  returnPurchase: execute,
  reversePurchase: execute,
}));
vi.mock('@/features/production/supabase/production', () => ({
  postBatch: execute,
}));
vi.mock('@/features/register/supabase/register', () => ({
  openShift: execute,
  closeShift: execute,
  postRegisterMovement: execute,
}));
const id = 'b2000000-0000-4000-8000-000000000001';
const access = {
  storeId: id,
  userId: 'owner',
  role: 'owner' as const,
  storeName: 'Test',
};
const base = { storeId: id, key: id };
const cases = [
  [
    'stock',
    usePostStock,
    {
      ...base,
      itemId: id,
      stock: {
        kind: 'wastage',
        quantity: '1',
        value: '',
        zeroAcknowledged: false,
        reason: 'Measured waste',
      },
    },
  ],
  [
    'count',
    usePostCount,
    {
      ...base,
      itemId: id,
      countId: id,
      quantity: '1',
      value: '0',
      zeroAcknowledged: true,
    },
  ],
  [
    'purchase',
    usePostPurchase,
    { ...base, purchaseId: id, version: 1, amount: '0', method: 'Cash' },
  ],
  [
    'supplier payment',
    useRecordPayment,
    {
      ...base,
      purchaseId: id,
      payment: {
        amount: '100',
        method: 'Cash',
        kind: 'payment',
        reference: '',
        reason: 'Actual payment',
      },
    },
  ],
  [
    'supplier return',
    useReturnPurchase,
    {
      ...base,
      purchaseId: id,
      itemId: id,
      quantity: '1',
      reason: 'Actual return',
    },
  ],
  [
    'receipt reversal',
    useReversePurchase,
    { ...base, purchaseId: id, reason: 'Correction' },
  ],
  [
    'production',
    usePostBatch,
    {
      ...base,
      input: {
        recipeId: id,
        plannedQty: '1',
        actualYield: '1',
        status: 'posted',
        reason: 'Measured batch',
        inputs: [{ itemId: id, quantity: '1' }],
      },
    },
  ],
  ['drawer opening', useOpenShift, { ...base, opening: '100' }],
  [
    'drawer closing',
    useCloseShift,
    { ...base, shiftId: id, counted: '100', note: '' },
  ],
  [
    'drawer movement',
    usePostRegisterMovement,
    {
      ...base,
      shiftId: id,
      amount: '10',
      kind: 'pay_out',
      reason: 'Actual payout',
    },
  ],
] as const;
beforeEach(() => {
  sessionStorage.clear();
  execute.mockReset();
});
it.each(cases)(
  'recovers %s after reload without submitting a fresh key',
  async (_name, useAction, request) => {
    execute
      .mockRejectedValueOnce(new CommandError('Response lost', true))
      .mockResolvedValue({ id });
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const first = renderHook(() => useAction(access), { wrapper });
    // Every member accepts its own validated command; the table exercises the common recovery contract.
    act(() => first.result.current.mutate(request as never));
    await waitFor(() => expect(first.result.current.error).toBeTruthy());
    first.unmount();
    const restored = renderHook(() => useAction(access), { wrapper });
    expect(restored.result.current.pending).toEqual(request);
    expect(restored.result.current.locked).toBe(true);
    act(() =>
      restored.result.current.mutate({
        ...request,
        key: crypto.randomUUID(),
      } as never),
    );
    expect(execute).toHaveBeenCalledTimes(1);
    act(() => restored.result.current.retry());
    await waitFor(() => expect(restored.result.current.pending).toBeNull());
    expect(execute.mock.calls.map(([value]) => value)).toEqual([
      request,
      request,
    ]);
  },
);
