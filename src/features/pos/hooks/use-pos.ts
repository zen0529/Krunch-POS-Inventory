import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { postCheckout } from '../supabase/pos';
import { invalidateCheckout, posCatalogOptions } from '../tanstack/pos';
export function usePosCatalog(
  access: StoreAccess,
  search: string,
  categoryId: string,
  page: number,
) {
  return useQuery(posCatalogOptions(access, search, categoryId, page));
}
export function useCheckout(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: postCheckout,
    onSuccess: () => invalidateCheckout(client, access),
  });
}
