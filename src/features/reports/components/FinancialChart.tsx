import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { ReportRow } from '../types';
export function FinancialChart({ rows }: { rows: ReportRow[] }) {
  if (!rows.length)
    return (
      <p className="rounded-lg border border-border p-5">
        No sales or costs in this period.
      </p>
    );
  const data = rows.map((row) => ({
    period: row.period,
    'Net sales': Number(row.net_sales),
    COGS: Number(row.cogs),
    'Operating costs': Number(row.total_operating_costs),
  }));
  return (
    <section
      aria-label="Sales and costs chart in Philippine pesos"
      className="min-w-0 rounded-lg border border-border bg-surface p-4"
    >
      <h2 className="mb-4 font-semibold">Sales and costs (PHP · Manila)</h2>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="period" minTickGap={40} />
            <YAxis width={65} />
            <Tooltip />
            <Legend />
            <Line
              dataKey="Net sales"
              stroke="var(--primary-solid)"
              strokeWidth={2}
            />
            <Line dataKey="COGS" stroke="var(--info)" />
            <Line dataKey="Operating costs" stroke="var(--muted-foreground)" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
