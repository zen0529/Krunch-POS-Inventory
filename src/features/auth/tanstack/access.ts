import { queryOptions } from '@tanstack/react-query';
import { readAccess } from '../supabase/auth';

export const accessKey = (userId: string) =>
  ['auth', 'access', userId] as const;
export const accessOptions = (userId: string) =>
  queryOptions({
    queryKey: accessKey(userId),
    queryFn: ({ signal }) => readAccess(userId, signal),
    staleTime: 0,
    // Access revocation must reach an open tab even without navigation or focus changes.
    refetchInterval: 10_000,
    refetchIntervalInBackground: true,
  });
