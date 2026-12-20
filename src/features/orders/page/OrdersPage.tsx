import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOrders, useOrderOperators } from '../hooks/use-orders';
import { OrdersTable } from '../components/OrdersTable';
import type { OrderFilters } from '../types';
export function OrdersPage() {
  const access = useOutletContext<StoreAccess>();
  const [filters, setFilters] = useState<OrderFilters>({
    page: 0,
    from: '',
    through: '',
    number: '',
    method: '',
    cashierId: '',
    status: '',
  });
  const orders = useOrders(access, filters);
  const operators = useOrderOperators(access);
  const change = (patch: Partial<OrderFilters>) =>
    setFilters({ ...filters, ...patch, page: 0 });
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Orders</h1>
        <Button asChild>
          <Link to="/pos">New order</Link>
        </Button>
      </header>
      <p className="text-muted-foreground">
        {access.role === 'cashier'
          ? 'Your recorded orders.'
          : 'All store orders.'}{' '}
        Date filters use Asia/Manila.
      </p>
      <div className="flex flex-wrap gap-3">
        <label htmlFor="orders-status">
          Financial status
          <select
            id="orders-status"
            aria-label="Financial status"
            className="block min-h-11 rounded-md border border-border bg-surface p-2"
            value={filters.status}
            onChange={(event) => change({ status: event.target.value })}
          >
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="partially_refunded">Partially refunded</option>
            <option value="refunded">Refunded</option>
          </select>
        </label>
        {access.role === 'owner' && (
          <label htmlFor="orders-operator">
            Cashier
            <select
              id="orders-operator"
              aria-label="Cashier"
              className="block min-h-11 rounded-md border border-border bg-surface p-2"
              value={filters.cashierId}
              onChange={(event) => change({ cashierId: event.target.value })}
            >
              <option value="">All operators</option>
              {operators.data?.map((operator) => (
                <option key={operator.user_id} value={operator.user_id}>
                  {operator.profiles?.display_name ?? operator.user_id}
                </option>
              ))}
            </select>
            {operators.error && (
              <span role="alert">{operators.error.message}</span>
            )}
          </label>
        )}
        <label>
          From
          <Input
            type="date"
            value={filters.from}
            onChange={(event) => change({ from: event.target.value })}
          />
        </label>
        <label>
          Through
          <Input
            type="date"
            value={filters.through}
            onChange={(event) => change({ through: event.target.value })}
          />
        </label>
        <label>
          Order number
          <Input
            inputMode="numeric"
            value={filters.number}
            onChange={(event) => change({ number: event.target.value })}
          />
        </label>
        <label>
          Payment
          <select
            className="block min-h-11 rounded-md border border-border bg-surface p-2"
            value={filters.method}
            onChange={(event) => change({ method: event.target.value })}
          >
            <option value="">All payments</option>
            <option>Cash</option>
            <option>GCash</option>
          </select>
        </label>
      </div>
      <Button
        variant="outline"
        disabled={orders.isFetching}
        onClick={() => void orders.refetch()}
      >
        Refresh orders
      </Button>
      {orders.isPending && <p role="status">Loading orders…</p>}
      {orders.isRefetching && <p role="status">Updating orders…</p>}
      {orders.error && (
        <p role="alert" className="text-danger">
          {orders.error.message}
        </p>
      )}
      {orders.data && (
        <>
          <OrdersTable rows={orders.data.rows} />
          {!orders.data.rows.length && <p>No matching orders.</p>}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              disabled={!filters.page}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Previous
            </Button>
            <span>
              Page {filters.page + 1} · {orders.data.total} orders
            </span>
            <Button
              variant="outline"
              disabled={(filters.page + 1) * 20 >= orders.data.total}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </main>
  );
}
