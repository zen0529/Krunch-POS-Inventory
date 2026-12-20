import { csv } from '@/lib/csv';
import type { ReportKind, ReportRange, ReportRow } from '../types';
export function reportRange(
  preset: 'today' | 'yesterday' | '7days' | 'month',
  now = new Date(),
): ReportRange {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string) =>
    parts.find((item) => item.type === type)!.value;
  const through = `${part('year')}-${part('month')}-${part('day')}`;
  const shift = (days: number) => {
    const day = new Date(`${through}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
  };
  return preset === 'yesterday'
    ? { from: shift(-1), through: shift(-1) }
    : {
        from:
          preset === 'month'
            ? `${through.slice(0, 7)}-01`
            : preset === '7days'
              ? shift(-6)
              : through,
        through,
      };
}
const financial = [
  'gross_sales',
  'discounts',
  'refunds',
  'net_sales',
  'cogs',
  'gross_profit',
  'operating_expenses',
  'wastage_loss',
  'stock_loss',
  'purchase_return_variance',
  'net_operating_profit',
  'capital_spending',
  'purchase_spending',
];
const fields: Record<ReportKind | 'ingredients', string[]> = {
  ingredients: ['item', 'sku', 'unit', 'received_quantity', 'received_value'],
  sales: [
    'period',
    'paid_orders',
    'units',
    ...financial,
    'average_order_value',
  ],
  profit: ['period', ...financial, 'gross_margin'],
  overview: ['period', ...financial],
  products: [
    'product',
    'variant',
    'flavor',
    'category',
    'units',
    'gross_sales',
    'discounts',
    'refunds',
    'net_sales',
    'cogs',
    'gross_profit',
  ],
  inventory: [
    'item',
    'sku',
    'unit',
    'active',
    'on_hand',
    'current_value',
    'reorder_point',
    'low_stock',
    'window_received',
    'window_usage',
    'window_wastage',
    'window_wastage_value',
    'count_variance',
    'window_movement',
  ],
  purchasing: [
    'purchase_no',
    'supplier',
    'reference',
    'status',
    'posted_at',
    'original_value',
    'window_received',
    'window_paid',
    'window_refunded',
    'window_return_credit',
    'window_return_variance',
    'current_outstanding',
    'current_supplier_credit',
  ],
  expenses: ['category', 'classification', 'method', 'net_paid'],
  cashflow: [
    'section',
    'reference',
    'method',
    'status',
    'period',
    'inflow',
    'outflow',
    'net_flow',
    'opening_cash',
    'expected_cash',
    'counted_cash',
    'difference',
  ],
};
const amounts = new Set([
  ...financial,
  'average_order_value',
  'current_value',
  'window_wastage_value',
  'original_value',
  'window_paid',
  'window_refunded',
  'window_return_credit',
  'window_return_variance',
  'current_outstanding',
  'current_supplier_credit',
  'net_paid',
  'inflow',
  'outflow',
  'net_flow',
  'opening_cash',
  'expected_cash',
  'counted_cash',
  'difference',
]);
export function reportColumns(kind: ReportKind | 'ingredients') {
  return fields[kind].map((key) => ({
    key,
    label:
      key === 'cogs'
        ? 'COGS (PHP)'
        : `${key.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase())}${amounts.has(key) || key === 'received_value' || (kind === 'purchasing' && key === 'window_received') ? ' (PHP)' : key === 'gross_margin' ? ' (%)' : key === 'period' || key === 'posted_at' ? ' (Manila)' : ''}`,
  }));
}
export function reportCsv(
  kind: ReportKind | 'ingredients',
  rows: ReportRow[],
  range: ReportRange,
  payments: { method: string; received: string; refunded: string }[] = [],
) {
  const columns = reportColumns(kind);
  return csv([
    [
      'Report',
      kind,
      'From',
      range.from,
      'Through (inclusive)',
      range.through,
      'Timezone',
      'Asia/Manila',
    ],
    columns.map((column) => column.label),
    ...rows.map((row) => columns.map((column) => row[column.key] ?? '')),
    ...(kind === 'sales'
      ? [
          [],
          ['Customer payment method', 'Received (PHP)', 'Refunded (PHP)'],
          ...payments.map((payment) => [
            payment.method,
            payment.received,
            payment.refunded,
          ]),
        ]
      : []),
  ]);
}
export const peso = (value: string | null | undefined) =>
  value == null
    ? '—'
    : new Intl.NumberFormat('en-PH', {
        style: 'currency',
        currency: 'PHP',
      }).format(Number(value));
const quantities = new Set([
  'paid_orders',
  'units',
  'gross_margin',
  'on_hand',
  'reorder_point',
  'window_received',
  'window_usage',
  'window_wastage',
  'count_variance',
  'window_movement',
  'received_quantity',
]);
export function formatReportValue(
  column: { key: string; label: string },
  value: string | null,
) {
  if (value == null) return '—';
  if (!/^-?\d+(\.\d+)?$/.test(value)) return value;
  if (column.label.includes('(PHP)'))
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      maximumFractionDigits: 8,
    }).format(Number(value));
  return quantities.has(column.key)
    ? new Intl.NumberFormat('en-PH', { maximumFractionDigits: 8 }).format(
        Number(value),
      )
    : value;
}
