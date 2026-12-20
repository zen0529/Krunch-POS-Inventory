import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { StoreAccess } from '@/features/auth';
import type { ReportKind, ReportFilters } from '../types';
import { reportOptions } from '../tanstack/reports';
export function useReport(
  access: StoreAccess,
  kind: ReportKind,
  filters: ReportFilters,
) {
  return useQuery(reportOptions(access, kind, filters));
}
export function useExportReport(access: StoreAccess) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      kind,
      filters,
    }: {
      kind: ReportKind;
      filters: ReportFilters;
    }) =>
      client.fetchQuery({
        ...reportOptions(access, kind, { ...filters, exportAll: true }),
        staleTime: 0,
      }),
  });
}
