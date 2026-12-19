import { queryOptions } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { readTeam } from '../supabase/team';

export const teamKey = (access: StoreAccess) =>
  ['settings', access.storeId, access.userId, access.role, 'team'] as const;
export const teamOptions = (access: StoreAccess) =>
  queryOptions({
    queryKey: teamKey(access),
    queryFn: ({ signal }) => readTeam(access.storeId, signal),
  });
