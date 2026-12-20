import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { teamOptions } from '@/features/settings';
import type { OrderFilters } from '../types';
import {
  ordersOptions,
  orderOptions,
  orderCostOptions,
  refundsOptions,
  returnOptions,
  invalidateOrderActions,
} from '../tanstack/orders';
import { postRefund, postStockReturn } from '../supabase/orders';
import { useRecoverableAction } from '@/lib/use-recoverable-action';
import { refundRequestSchema, returnRequestSchema } from '../schemas';
export function useOrders(access: StoreAccess, filters: OrderFilters) {
  return useQuery(ordersOptions(access, filters));
}
export function useOrderOperators(access: StoreAccess) {
  return useQuery({ ...teamOptions(access), enabled: access.role === 'owner' });
}
export function useOrder(access: StoreAccess, id: string) {
  return useQuery(orderOptions(access, id));
}
export function useOrderCost(access: StoreAccess, id: string) {
  return useQuery(orderCostOptions(access, id));
}
export function useRefunds(access: StoreAccess, id: string, page: number) {
  return useQuery(refundsOptions(access, id, page));
}
export function useReturnAvailability(
  access: StoreAccess,
  id: string,
  page: number,
) {
  return useQuery(returnOptions(access, id, page));
}
export function useRefund(access: StoreAccess, orderId: string) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.refund.${access.storeId}.${access.userId}.${orderId}`,
    schema: refundRequestSchema.refine(
      (request) =>
        request.storeId === access.storeId && request.orderId === orderId,
    ),
    execute: postRefund,
    invalidate: () => invalidateOrderActions(client, access),
  });
}
export function useStockReturn(access: StoreAccess, orderId: string) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.stock-return.${access.storeId}.${access.userId}.${orderId}`,
    schema: returnRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: postStockReturn,
    invalidate: () => invalidateOrderActions(client, access),
  });
}
