import { queryOptions } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import type { OrderFilters } from '../types';
import {
  readOrders,
  readOrder,
  readOrderCost,
  readRefunds,
  readReturnAvailability,
} from '../supabase/orders';
export const ordersKey = (access: StoreAccess) =>
  ['orders', access.storeId, access.userId, access.role] as const;
export const ordersOptions = (access: StoreAccess, filters: OrderFilters) =>
  queryOptions({
    queryKey: [...ordersKey(access), 'list', filters],
    queryFn: ({ signal }) => readOrders(access.storeId, filters, signal),
    staleTime: 5_000,
  });
export const orderOptions = (access: StoreAccess, id: string) =>
  queryOptions({
    queryKey: [...ordersKey(access), 'detail', id],
    queryFn: ({ signal }) => readOrder(access.storeId, id, signal),
    enabled: !!id,
    staleTime: 30_000,
  });
export const orderCostOptions = (access: StoreAccess, id: string) =>
  queryOptions({
    queryKey: [...ordersKey(access), 'cost', id],
    queryFn: ({ signal }) => readOrderCost(access.storeId, id, signal),
    enabled: !!id && access.role === 'owner',
    staleTime: 30_000,
  });
export const refundsOptions = (access: StoreAccess, id: string, page: number) =>
  queryOptions({
    queryKey: [...ordersKey(access), 'refunds', id, page],
    queryFn: ({ signal }) => readRefunds(access.storeId, id, page, signal),
    staleTime: 5_000,
  });
export const returnOptions = (access: StoreAccess, id: string, page: number) =>
  queryOptions({
    queryKey: [...ordersKey(access), 'returns', id, page],
    queryFn: ({ signal }) =>
      readReturnAvailability(access.storeId, id, page, signal),
    enabled: access.role === 'owner',
    staleTime: 5_000,
  });
export { invalidateSales as invalidateOrderActions } from '@/lib/sale-cache';
