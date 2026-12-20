import { useRecoverableAction } from '@/lib/use-recoverable-action';
import { batchRequestSchema } from '../schemas';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import {
  batchesOptions,
  productionRecipesOptions,
  invalidateProduction,
} from '../tanstack/production';
import { postBatch } from '../supabase/production';
export function useProductionRecipes(access: StoreAccess) {
  return useQuery(productionRecipesOptions(access));
}
export function useBatches(
  access: StoreAccess,
  page: number,
  from: string,
  through: string,
) {
  return useQuery(batchesOptions(access, page, from, through));
}
export function usePostBatch(access: StoreAccess) {
  const client = useQueryClient();
  return useRecoverableAction({
    storageKey: `krunch.postBatch.${access.storeId}.${access.userId}`,
    schema: batchRequestSchema.refine(
      (request) => request.storeId === access.storeId,
    ),
    execute: postBatch,
    invalidate: () => invalidateProduction(client, access),
  });
}
