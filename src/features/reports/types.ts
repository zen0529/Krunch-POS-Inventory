export type ReportKind =
  | 'sales'
  | 'products'
  | 'inventory'
  | 'purchasing'
  | 'expenses'
  | 'profit'
  | 'cashflow'
  | 'overview';
export type ReportRow = Record<string, string | null>;
export type ReportRange = { from: string; through: string };
export type ReportFilters = ReportRange & {
  page: number;
  group: 'variant' | 'flavor' | 'category' | 'ingredient';
  bucket: 'day' | 'hour';
  exportAll?: boolean;
};
