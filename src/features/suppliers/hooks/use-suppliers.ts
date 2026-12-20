import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { suppliersKey, suppliersOptions } from '../tanstack/suppliers';
import { saveSupplier } from '../supabase/suppliers';

export function useSuppliers(
  access: StoreAccess,
  search = '',
  page = 0,
  active = true,
) {
  return useQuery(suppliersOptions(access, search, page, active));
}
export function useSaveSupplier(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveSupplier,
    onSuccess: () =>
      client.invalidateQueries({ queryKey: suppliersKey(access) }),
  });
}
