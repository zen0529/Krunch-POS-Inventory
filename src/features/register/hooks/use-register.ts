import { useRecoverableAction } from '@/lib/use-recoverable-action';
import {
  openingRequestSchema,
  closingRequestSchema,
  movementRequestSchema,
} from '../schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  ownShiftOptions,
  shiftsOptions,
  shiftOptions,
  registerMovementsOptions,
  invalidateRegister,
  openDrawersOptions,
} from '../tanstack/register';
import {
  openShift,
  closeShift,
  postRegisterMovement,
} from '../supabase/register';
export function useOwnShift(access: StoreAccess) {
  return useQuery(ownShiftOptions(access));
}
export function useOpenDrawers(access: StoreAccess) {
  return useQuery(openDrawersOptions(access));
}
export function useShifts(access: StoreAccess, page: number) {
  return useQuery(shiftsOptions(access, page));
}
export function useShift(access: StoreAccess, id: string) {
  return useQuery(shiftOptions(access, id));
}
export function useRegisterMovements(
  access: StoreAccess,
  id: string,
  page: number,
) {
  return useQuery(registerMovementsOptions(access, id, page));
}
export function useOpenShift(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.openShift.${access.storeId}.${access.userId}`,
    schema: openingRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: openShift,
    invalidate: () => invalidateRegister(client, access),
  });
}
export function useCloseShift(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.closeShift.${access.storeId}.${access.userId}`,
    schema: closingRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: closeShift,
    invalidate: () => invalidateRegister(client, access),
  });
}
export function usePostRegisterMovement(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.postRegisterMovement.${access.storeId}.${access.userId}`,
    schema: movementRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: postRegisterMovement,
    invalidate: () => invalidateRegister(client, access),
  });
}
