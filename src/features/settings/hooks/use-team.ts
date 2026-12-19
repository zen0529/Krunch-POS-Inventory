import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { configureCashier } from '../supabase/team';
import { teamKey, teamOptions } from '../tanstack/team';

export function useTeam(access: StoreAccess) {
  const client = useQueryClient();
  return {
    query: useQuery(teamOptions(access)),
    mutation: useMutation({
      mutationFn: configureCashier,
      onSuccess: () => client.invalidateQueries({ queryKey: teamKey(access) }),
    }),
  };
}
