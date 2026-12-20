import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { useRecoverableAction } from '@/lib/use-recoverable-action';
import { expenseRequestSchema, reversalRequestSchema } from '../schemas';
import {
  postExpense,
  reverseExpense,
  uploadReceipt,
  receiptDownload,
  saveExpenseCategory,
} from '../supabase/expenses';
import {
  expenseCategoriesOptions,
  expensesOptions,
  expenseOptions,
  invalidateExpenses,
  expensesKey,
} from '../tanstack/expenses';
import type { ExpenseFilters } from '../types';
export function useExpenseCategories(access: StoreAccess) {
  return useQuery(expenseCategoriesOptions(access));
}
export function useSaveExpenseCategory(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveExpenseCategory,
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: expenseCategoriesOptions(access).queryKey,
      }),
  });
}
export function useExpenses(access: StoreAccess, filters: ExpenseFilters) {
  return useQuery(expensesOptions(access, filters));
}
export function useExpense(access: StoreAccess, id: string) {
  return useQuery(expenseOptions(access, id));
}
export function usePostExpense(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.expense.${access.storeId}.${access.userId}`,
    schema: expenseRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: postExpense,
    invalidate: () => invalidateExpenses(client, access),
  });
}
export function useReverseExpense(access: StoreAccess, id: string) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.expense-reversal.${access.storeId}.${access.userId}.${id}`,
    schema: reversalRequestSchema.refine(
      (request) =>
        request.storeId === access.storeId && request.expenseId === id,
    ),
    execute: reverseExpense,
    invalidate: () => invalidateExpenses(client, access),
  });
}
export function useUploadReceipt() {
  return useMutation({ mutationFn: uploadReceipt });
}
export function useReceiptDownload(access: StoreAccess, path: string) {
  return useQuery({
    queryKey: [...expensesKey(access), 'receipt', path],
    queryFn: () => receiptDownload(path),
    enabled: false,
    staleTime: 0,
    gcTime: 60_000,
  });
}
