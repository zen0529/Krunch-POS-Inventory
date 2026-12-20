import { queryOptions } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import { readReport } from '../supabase/reports';
import type { ReportKind, ReportFilters } from '../types';
export const reportOptions = (
  access: StoreAccess,
  kind: ReportKind,
  filters: ReportFilters,
) =>
  queryOptions({
    queryKey: [
      'reports',
      access.storeId,
      access.userId,
      access.role,
      kind,
      filters,
    ],
    queryFn: ({ signal }) => readReport(access.storeId, kind, filters, signal),
    staleTime: 5_000,
  });
