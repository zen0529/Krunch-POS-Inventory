import type { ReportRow } from '../types';
import { peso } from '../utils/reports';
export function ReportMetrics({ summary }: { summary: ReportRow }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[
        ['net_sales', 'Net sales'],
        ['paid_orders', 'Paid orders'],
        ['cogs', 'COGS'],
        ['gross_profit', 'Gross profit'],
        ['total_operating_costs', 'Operating costs incl. stock losses'],
        ['net_operating_profit', 'Net operating profit'],
        ['purchase_spending', 'Paid purchases'],
        ['capital_spending', 'Capital spending'],
      ].map(([key, label]) => (
        <section
          key={key}
          className="rounded-lg border border-border bg-surface p-4"
        >
          <h2 className="text-sm text-muted-foreground">{label}</h2>
          <p className="mt-2 text-2xl font-semibold">
            {key === 'paid_orders' ? summary[key] : peso(summary[key])}
          </p>
        </section>
      ))}
    </div>
  );
}
