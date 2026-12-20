import { queryOptions, type QueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  readPurchase,
  readPurchases,
  readSupplierPayments,
  readPurchaseReturns,
} from '../supabase/purchases';
import type { PurchaseFilters } from '../types';

export const purchasesKey = (access: StoreAccess) =>
  ['purchases', access.storeId, access.userId, access.role] as const;
export const supplierPaymentsOptions = (
  access: StoreAccess,
  id: string,
  page: number,
) =>
  queryOptions({
    queryKey: [...purchasesKey(access), 'payments', id, page],
    queryFn: ({ signal }) =>
      readSupplierPayments(access.storeId, id, page, signal),
    staleTime: 10_000,
  });
export const purchaseReturnsOptions = (
  access: StoreAccess,
  id: string,
  page: number,
) =>
  queryOptions({
    queryKey: [...purchasesKey(access), 'returns', id, page],
    queryFn: ({ signal }) =>
      readPurchaseReturns(access.storeId, id, page, signal),
    staleTime: 10_000,
  });
export const purchasesOptions = (
  access: StoreAccess,
  filters: PurchaseFilters,
) =>
  queryOptions({
    queryKey: [...purchasesKey(access), 'list', filters],
    queryFn: ({ signal }) => readPurchases(access.storeId, filters, signal),
    staleTime: 10_000,
  });
export const purchaseOptions = (access: StoreAccess, id: string) =>
  queryOptions({
    queryKey: [...purchasesKey(access), 'detail', id],
    queryFn: ({ signal }) => readPurchase(access.storeId, id, signal),
    staleTime: 5_000,
  });
export async function invalidatePurchases(
  client: QueryClient,
  access: StoreAccess,
) {
  await Promise.all(
    [
      'purchases',
      'suppliers',
      'inventory',
      'recipes',
      'pos',
      'dashboard',
      'reports',
    ].map((domain) =>
      client.invalidateQueries({
        queryKey: [domain, access.storeId, access.userId, access.role],
      }),
    ),
  );
}
