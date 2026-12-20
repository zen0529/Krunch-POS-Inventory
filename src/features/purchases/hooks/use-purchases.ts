import { useRecoverableAction } from '@/lib/use-recoverable-action';
import {
  postPurchaseRequestSchema,
  paymentRequestSchema,
  returnRequestSchema,
  reverseRequestSchema,
} from '../schemas';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import type { PurchaseFilters } from '../types';
import {
  savePurchase,
  postPurchase,
  recordPayment,
  returnPurchase,
  reversePurchase,
} from '../supabase/purchases';
import {
  invalidatePurchases,
  purchaseOptions,
  purchasesOptions,
  supplierPaymentsOptions,
  purchaseReturnsOptions,
} from '../tanstack/purchases';

export function usePurchases(access: StoreAccess, filters: PurchaseFilters) {
  return useQuery(purchasesOptions(access, filters));
}
export function usePurchase(access: StoreAccess, id: string) {
  return useQuery(purchaseOptions(access, id));
}
export function useSupplierPayments(
  access: StoreAccess,
  id: string,
  page: number,
) {
  return useQuery(supplierPaymentsOptions(access, id, page));
}
export function usePurchaseReturns(
  access: StoreAccess,
  id: string,
  page: number,
) {
  return useQuery(purchaseReturnsOptions(access, id, page));
}
export function useSavePurchase(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: savePurchase,
    onSuccess: () => invalidatePurchases(client, access),
  });
}
export function usePostPurchase(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.postPurchase.${access.storeId}.${access.userId}`,
    schema: postPurchaseRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: postPurchase,
    invalidate: () => invalidatePurchases(client, access),
  });
}
export function useRecordPayment(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.recordPayment.${access.storeId}.${access.userId}`,
    schema: paymentRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: recordPayment,
    invalidate: () => invalidatePurchases(client, access),
  });
}
export function useReturnPurchase(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.returnPurchase.${access.storeId}.${access.userId}`,
    schema: returnRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: returnPurchase,
    invalidate: () => invalidatePurchases(client, access),
  });
}
export function useReversePurchase(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.reversePurchase.${access.storeId}.${access.userId}`,
    schema: reverseRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: reversePurchase,
    invalidate: () => invalidatePurchases(client, access),
  });
}
