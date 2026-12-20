import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import type { ExpenseFilters } from '../types';
import {
  readExpenses,
  readExpense,
  readExpenseCategories,
} from '../supabase/expenses';
export const expensesKey = (access: StoreAccess) =>
  ['expenses', access.storeId, access.userId, access.role] as const;
export const expenseCategoriesOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: [...expensesKey(access), 'categories'],
    queryFn: ({ signal }) => readExpenseCategories(access.storeId, signal),
    staleTime: 30_000,
  });
export const expensesOptions = (access: StoreAccess, filters: ExpenseFilters) =>
  queryOptions({
    queryKey: [...expensesKey(access), 'list', filters],
    queryFn: ({ signal }) => readExpenses(access.storeId, filters, signal),
    staleTime: 5_000,
  });
export const expenseOptions = (access: StoreAccess, id: string) =>
  queryOptions({
    queryKey: [...expensesKey(access), 'detail', id],
    queryFn: ({ signal }) => readExpense(access.storeId, id, signal),
    staleTime: 5_000,
    enabled: !!id,
  });
export function invalidateExpenses(client: QueryClient, access: StoreAccess) {
  return Promise.all(
    ['expenses', 'register', 'dashboard', 'reports'].map((domain) =>
      client.invalidateQueries({
        queryKey: [domain, access.storeId, access.userId, access.role],
      }),
    ),
  );
}
