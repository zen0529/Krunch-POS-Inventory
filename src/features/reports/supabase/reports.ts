import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { manilaDateRange } from '@/lib/business-date';
import type { ReportKind, ReportFilters } from '../types';
const decimal = z.string().regex(/^-?\d+(\.\d+)?$/);
const summary = z
  .object({
    net_sales: decimal,
    paid_orders: decimal,
    cogs: decimal,
    gross_profit: decimal,
    total_operating_costs: decimal,
    net_operating_profit: decimal,
    purchase_spending: decimal,
    capital_spending: decimal,
  })
  .catchall(decimal.nullable());
const response = z.object({
  rows: z.array(z.record(z.string(), z.string().nullable())),
  total: z.number().int().nonnegative(),
  summary,
  from: z.iso.date(),
  through: z.iso.date(),
  timezone: z.literal('Asia/Manila'),
  payments: z.array(
    z.object({
      method: z.enum(['Cash', 'GCash']),
      received: decimal,
      refunded: decimal,
    }),
  ),
});
export async function readReport(
  storeId: string,
  kind: ReportKind,
  filters: ReportFilters,
  signal: AbortSignal,
) {
  manilaDateRange(filters.from, filters.through);
  const { data, error } = await supabase
    .rpc('report_data', {
      p_store_id: storeId,
      p_kind: kind,
      p_from: filters.from,
      p_through: filters.through,
      p_page: filters.page,
      p_page_size: 20,
      p_export: filters.exportAll ?? false,
      p_group: filters.group,
      p_bucket: filters.bucket,
    })
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return response.parse(data);
}
