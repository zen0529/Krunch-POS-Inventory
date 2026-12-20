import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { businessOptions, invalidateBusiness } from '../tanstack/business';
import { saveBusiness, uploadStoreLogo } from '../supabase/business';
import { toast } from 'sonner';
export function useBusiness(access: StoreAccess) {
  return useQuery(businessOptions(access));
}
export function useSaveBusiness(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveBusiness,
    onSuccess: async () => {
      await invalidateBusiness(client, access);
      toast.success('Business settings saved.');
    },
  });
}
export function useUploadStoreLogo() {
  return useMutation({ mutationFn: uploadStoreLogo });
}
