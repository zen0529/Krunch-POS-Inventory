import { useState } from 'react';
import { useMutation, type MutateOptions } from '@tanstack/react-query';
import type { z } from 'zod';
import { CommandError } from '@/lib/command';
const rejectedAfterReplay = [
  'INVALID_STOCK_COMMAND',
  'OPENING_ALREADY_POSTED',
  'ZERO_VALUE_ACK_REQUIRED',
  'INSUFFICIENT_STOCK',
  'INVALID_COUNT_STATE',
  'INVALID_COUNT_LINES',
  'STALE_COUNT',
  'STALE_PURCHASE',
  'STALE_PURCHASE_UNIT',
  'SUPPLIER_NOT_ACTIVE',
  'EMPTY_PURCHASE',
  'EXCESS_PAYMENT',
  'INVALID_PAYMENT_METHOD',
  'INVALID_PAYMENT',
  'INVALID_PURCHASE_STATE',
  'UNSAFE_REVERSAL',
  'INVALID_BATCH',
  'INVALID_BATCH_INPUTS',
  'RECIPE_NOT_ACTIVE',
  'SHIFT_ALREADY_OPEN',
  'DISCREPANCY_NOTE_REQUIRED',
  'INVALID_REGISTER_MOVEMENT',
  'ACTUAL_EXPENSE_REQUIRED',
  'ACTUAL_EXPENSE_REVERSAL_REQUIRED',
  'INVALID_EXPENSE',
  'INVALID_EXPENSE_SHIFT',
  'INVALID_EXPENSE_RECEIPT',
  'EXPENSE_CATEGORY_NOT_ACTIVE',
  'EXPENSE_ALREADY_REVERSED',
  'EXCESS_REFUND',
  'INSUFFICIENT_DRAWER_CASH',
  'SHIFT_CLOSED',
  'ACTUAL_REFUND_REQUIRED',
  'INVALID_VALUE',
  'REASON_REQUIRED',
  'SAFE_UNOPENED_REQUIRED',
  'EXCESS_RETURN',
  'STALE_RETURN_UNIT',
  'ITEM_NOT_ACTIVE',
  'INVALID_QUANTITY',
];
export function useRecoverableAction<T, R>({
  storageKey,
  schema,
  execute,
  invalidate,
}: {
  storageKey: string;
  schema: z.ZodType<T>;
  execute: (input: T) => Promise<R>;
  invalidate: () => Promise<unknown>;
}) {
  const [recovery] = useState(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      return { pending: raw ? schema.parse(JSON.parse(raw)) : null, error: '' };
    } catch {
      return {
        pending: null,
        error:
          'Saved request could not be read. Reconcile this browser’s request and history before posting another action.',
      };
    }
  });
  const [pending, setPending] = useState<T | null>(recovery.pending);
  const [storageError, setStorageError] = useState(recovery.error);
  const mutation = useMutation({
    mutationFn: execute,
    onSuccess: async () => {
      await invalidate();
      try {
        sessionStorage.removeItem(storageKey);
        setPending(null);
      } catch {
        throw new CommandError(
          'The operation committed, but its saved request could not be cleared. Retry the same request.',
          true,
        );
      }
    },
    onError: (error: Error) => {
      if (
        error instanceof CommandError &&
        !error.uncertain &&
        rejectedAfterReplay.includes(error.code)
      ) {
        try {
          sessionStorage.removeItem(storageKey);
          setPending(null);
        } catch {
          setStorageError(
            'Rejected request could not be cleared. Retry the saved request.',
          );
        }
      }
    },
  });
  function mutate(input: T, options?: MutateOptions<R, Error, T, unknown>) {
    if (pending || mutation.isPending || recovery.error) return;
    try {
      const parsed = schema.parse(input);
      sessionStorage.setItem(storageKey, JSON.stringify(parsed));
      setPending(parsed);
      setStorageError('');
      mutation.mutate(parsed, options);
    } catch {
      setStorageError(
        'The recovery key could not be saved. No operation was submitted.',
      );
    }
  }
  return {
    ...mutation,
    mutate,
    pending,
    storageError,
    locked: pending !== null || mutation.isPending || !!recovery.error,
    retry: (options?: MutateOptions<R, Error, T, unknown>) => {
      if (pending && !mutation.isPending) mutation.mutate(pending, options);
    },
  };
}
