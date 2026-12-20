import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useReport, useExportReport } from '../hooks/use-reports';
import { DateFilters } from '../components/DateFilters';
import { PaymentBreakdown } from '../components/PaymentBreakdown';
import { ReportMetrics } from '../components/ReportMetrics';
import { ReportTable } from '../components/ReportTable';
import { reportRange, reportCsv } from '../utils/reports';
import type { ReportFilters, ReportKind } from '../types';
const kinds: [ReportKind, string][] = [
  ['sales', 'Sales'],
  ['products', 'Products'],
  ['inventory', 'Inventory'],
  ['purchasing', 'Purchasing'],
  ['expenses', 'Expenses'],
  ['profit', 'Profit and loss'],
  ['cashflow', 'Cash flow'],
];
export function ReportsPage() {
  const access = useOutletContext<StoreAccess>();
  return access.role === 'owner' ? (
    <OwnerReports key={`${access.storeId}:${access.userId}`} access={access} />
  ) : (
    <main className="p-6">
      <h1>Owner access required</h1>
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
function OwnerReports({ access }: { access: StoreAccess }) {
  const [kind, setKind] = useState<ReportKind>('sales');
  const [filters, setFilters] = useState<ReportFilters>({
    ...reportRange('7days'),
    page: 0,
    group: 'variant',
    bucket: 'day',
  });
  const query = useReport(access, kind, filters);
  const exporting = useExportReport(access);
  const layout =
    kind === 'purchasing' && filters.group === 'ingredient'
      ? 'ingredients'
      : kind;
  const change = (patch: Partial<ReportFilters>) =>
    setFilters({ ...filters, ...patch, page: 0 });
  function download() {
    exporting.mutate(
      { kind, filters },
      {
        onSuccess: (data) => {
          const url = URL.createObjectURL(
            new Blob(
              ['\uFEFF', reportCsv(layout, data.rows, filters, data.payments)],
              {
                type: 'text/csv;charset=utf-8',
              },
            ),
          );
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = `krunch-${kind}-${filters.from}-${filters.through}.csv`;
          anchor.click();
          URL.revokeObjectURL(url);
          toast.success(`${data.rows.length} rows exported.`);
        },
      },
    );
  }
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Reports</h1>
          <p className="text-muted-foreground">
            Posted activity, historical cost snapshots and actual cash movement.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={exporting.isPending || !query.data}
          onClick={download}
        >
          {exporting.isPending ? 'Exporting…' : 'Export filtered report (CSV)'}
        </Button>
      </header>
      <nav aria-label="Report type" className="flex flex-wrap gap-2">
        {kinds.map(([value, label]) => (
          <Button
            key={value}
            variant={kind === value ? 'default' : 'outline'}
            aria-pressed={kind === value}
            onClick={() => {
              setKind(value);
              change({ group: 'variant' });
            }}
          >
            {label}
          </Button>
        ))}
      </nav>
      <DateFilters range={filters} onChange={change} />
      <div className="flex flex-wrap gap-3">
        {kind === 'purchasing' && (
          <label>
            Purchasing view
            <Select
              aria-label="Purchasing view"
              value={filters.group === 'ingredient' ? 'ingredient' : 'variant'}
              onChange={(event) =>
                change({ group: event.target.value as ReportFilters['group'] })
              }
            >
              <option value="variant">Receipts and payments</option>
              <option value="ingredient">Received cost by ingredient</option>
            </Select>
          </label>
        )}
        {kind === 'products' && (
          <label>
            Group products by
            <Select
              aria-label="Group products by"
              value={filters.group}
              onChange={(event) =>
                change({ group: event.target.value as ReportFilters['group'] })
              }
            >
              <option value="variant">Variant</option>
              <option value="flavor">Flavor</option>
              <option value="category">Category</option>
            </Select>
          </label>
        )}
        {(kind === 'sales' || kind === 'profit') && (
          <label>
            Time buckets
            <Select
              aria-label="Time buckets"
              value={filters.bucket}
              onChange={(event) =>
                change({
                  bucket: event.target.value as ReportFilters['bucket'],
                })
              }
            >
              <option value="day">Daily</option>
              <option value="hour">Hourly</option>
            </Select>
          </label>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Sales use payment date; refunds and stock returns use their posting
        dates. Monetary refunds consume original line totals in stable item
        order, capped per line; they do not imply returned units. Ingredient
        received costs include receipt reversals and are distinct from actual
        supplier payments. Inventory and payable balances are current. Cash
        reconciliation shows full shifts intersecting the selected dates. Paid
        purchases and capital spending are separate from operating profit.
      </p>
      {query.isPending && <p role="status">Loading report…</p>}
      {query.error && (
        <div>
          <p role="alert" className="text-danger">
            {query.error.message}
          </p>
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Retry report
          </Button>
        </div>
      )}
      {exporting.error && (
        <p role="alert" className="text-danger">
          {exporting.error.message}
        </p>
      )}
      {query.data && (
        <>
          <ReportMetrics summary={query.data.summary} />
          {kind === 'sales' && (
            <PaymentBreakdown payments={query.data.payments} />
          )}
          <p className="text-sm text-muted-foreground">
            {query.isFetching
              ? 'Refreshing…'
              : `${query.data.total} matching rows`}
          </p>
          <ReportTable kind={layout} rows={query.data.rows} />
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              disabled={!filters.page}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Previous page
            </Button>
            <span>Page {filters.page + 1}</span>
            <Button
              variant="outline"
              disabled={(filters.page + 1) * 20 >= query.data.total}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Next page
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
