import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { useInventory } from '@/features/inventory';
import {
  DateFilters,
  PaymentBreakdown,
  FinancialChart,
  ReportMetrics,
  ReportTable,
  useReport,
  reportRange,
  peso,
  type ReportFilters,
} from '@/features/reports';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { StockAlerts } from '../components/StockAlerts';
export function OverviewPage() {
  const access = useOutletContext<StoreAccess>();
  return access.role === 'owner' ? (
    <OwnerOverview key={`${access.storeId}:${access.userId}`} access={access} />
  ) : (
    <main className="p-6">
      <h1>Owner access required</h1>
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
function OwnerOverview({ access }: { access: StoreAccess }) {
  const [group, setGroup] = useState<'variant' | 'flavor'>('variant');
  const [range, setRange] = useState(() => reportRange('today'));
  const filters: ReportFilters = {
    ...range,
    page: 0,
    group: 'variant',
    bucket: range.from === range.through ? 'hour' : 'day',
    exportAll: true,
  };
  const overview = useReport(access, 'overview', filters);
  const products = useReport(access, 'products', {
    ...filters,
    group,
    exportAll: false,
  });
  const stockFilters = {
    search: '',
    type: '',
    active: true,
    page: 0,
    sort: 'name' as const,
    ascending: true,
  };
  const low = useInventory(access, { ...stockFilters, status: 'low' });
  const out = useInventory(access, { ...stockFilters, status: 'out' });
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Overview</h1>
        <p className="text-muted-foreground">
          {access.storeName} · Sales, costs and stock at a glance.
        </p>
      </header>
      <DateFilters range={range} onChange={setRange} />
      {(overview.error || products.error || low.error || out.error) && (
        <Button
          variant="outline"
          disabled={
            overview.isFetching ||
            products.isFetching ||
            low.isFetching ||
            out.isFetching
          }
          onClick={() => {
            for (const query of [overview, products, low, out])
              if (query.error) void query.refetch();
          }}
        >
          Retry failed overview data
        </Button>
      )}
      {overview.isPending && <p role="status">Loading overview…</p>}
      {overview.error && (
        <p role="alert" className="text-danger">
          {overview.error.message}
        </p>
      )}
      {overview.data && (
        <>
          <ReportMetrics summary={overview.data.summary} />
          {overview.isFetching && <p role="status">Refreshing overview…</p>}
          <FinancialChart rows={overview.data.rows} />
          <div className="grid gap-4 lg:grid-cols-2">
            <PaymentBreakdown payments={overview.data.payments} />
            <section className="rounded-lg border border-border bg-surface p-5">
              <h2 className="font-semibold">Current balances</h2>
              <p className="mt-3">
                Inventory value: {peso(overview.data.summary.inventory_value)}
              </p>
              <p>
                Supplier payables:{' '}
                {peso(overview.data.summary.outstanding_payables)}
              </p>
              <p>
                Supplier credit: {peso(overview.data.summary.supplier_credit)}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                Current balances are independent of the selected dates.
              </p>
            </section>
          </div>
        </>
      )}
      <section className="space-y-3">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="text-lg font-semibold">
            Top products and flavors by net sales
          </h2>
          <Link className="text-primary-solid underline" to="/reports">
            View all reports
          </Link>
        </div>
        <label>
          Rank by
          <Select
            aria-label="Rank by"
            value={group}
            onChange={(event) =>
              setGroup(event.target.value as 'variant' | 'flavor')
            }
          >
            <option value="variant">Product variant</option>
            <option value="flavor">Flavor</option>
          </Select>
        </label>
        {products.isPending && <p>Loading products…</p>}
        {products.error && <p role="alert">{products.error.message}</p>}
        {products.data && (
          <ReportTable
            kind="products"
            compact
            rows={products.data.rows.slice(0, 5)}
          />
        )}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Stock alerts (current)</h2>
        {(low.isPending || out.isPending) && <p>Loading stock alerts…</p>}
        {(low.error || out.error) && (
          <p role="alert">{low.error?.message ?? out.error?.message}</p>
        )}
        {low.data && out.data && (
          <>
            <p>
              {low.data.total} low-stock items · {out.data.total} out of stock
            </p>
            <StockAlerts
              rows={[...out.data.rows, ...low.data.rows].slice(0, 10)}
            />
            {!low.data.total && !out.data.total && (
              <p>No active stock alerts.</p>
            )}
            <Link className="text-primary-solid underline" to="/inventory">
              Review inventory
            </Link>
          </>
        )}
      </section>
      <p className="text-sm text-muted-foreground">
        Refunds and returns affect their posting dates. Paid purchases and
        capital spending are separate from operating profit.
      </p>
    </main>
  );
}
