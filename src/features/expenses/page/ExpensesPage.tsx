import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { useExpenses, useExpenseCategories } from '../hooks/use-expenses';
import { ExpenseForm } from '../components/ExpenseForm';
import { ExpenseTable } from '../components/ExpenseTable';
import type { ExpenseFilters } from '../types';
export function ExpensesPage() {
  const access = useOutletContext<StoreAccess>();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link to="/">Return to workspace</Link>
      </main>
    );
  return (
    <OwnerExpenses key={`${access.storeId}:${access.userId}`} access={access} />
  );
}
function OwnerExpenses({ access }: { access: StoreAccess }) {
  const [adding, setAdding] = useState(false);
  const [filters, setFilters] = useState<ExpenseFilters>({
    page: 0,
    from: '',
    through: '',
    search: '',
    categoryId: '',
    method: '',
    classification: '',
    status: '',
  });
  const query = useExpenses(access, filters);
  const categories = useExpenseCategories(access);
  const change = (patch: Partial<ExpenseFilters>) =>
    setFilters({ ...filters, ...patch, page: 0 });
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Expenses</h1>
          <p className="text-muted-foreground">
            Actual operating costs and capital purchases.
          </p>
        </div>
        <Button onClick={() => setAdding(!adding)}>
          {adding ? 'Hide expense form' : 'Add expense'}
        </Button>
      </header>
      <div className="flex flex-wrap gap-3">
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
          Search expenses
          <Input
            value={filters.search}
            onChange={(event) => change({ search: event.target.value })}
          />
        </label>
        <label>
          Category
          <Select
            aria-label="Expense category filter"
            value={filters.categoryId}
            onChange={(event) => change({ categoryId: event.target.value })}
          >
            <option value="">All categories</option>
            {categories.data?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </label>
        <label>
          Payment
          <Select
            aria-label="Expense payment filter"
            value={filters.method}
            onChange={(event) => change({ method: event.target.value })}
          >
            <option value="">All payments</option>
            <option>Cash</option>
            <option>GCash</option>
            <option>Other</option>
          </Select>
        </label>
        <label>
          Classification
          <Select
            aria-label="Expense classification filter"
            value={filters.classification}
            onChange={(event) => change({ classification: event.target.value })}
          >
            <option value="">All classifications</option>
            <option value="operating">Operating</option>
            <option value="capital">Capital</option>
          </Select>
        </label>
        <label>
          Status
          <Select
            aria-label="Expense status filter"
            value={filters.status}
            onChange={(event) => change({ status: event.target.value })}
          >
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="reversed">Reversed</option>
          </Select>
        </label>
      </div>
      <Button
        variant="outline"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        Refresh expenses
      </Button>
      {query.isPending && <p role="status">Loading expenses…</p>}
      {query.isRefetching && <p role="status">Updating expenses…</p>}
      {query.error && (
        <p role="alert" className="text-danger">
          {query.error.message}
        </p>
      )}
      {query.data && (
        <>
          <ExpenseTable rows={query.data.rows} />
          {!query.data.rows.length && <p>No matching expenses.</p>}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              disabled={!filters.page}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Previous expenses
            </Button>
            <span>
              Page {filters.page + 1} · {query.data.total} expenses
            </span>
            <Button
              variant="outline"
              disabled={(filters.page + 1) * 20 >= query.data.total}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Next expenses
            </Button>
          </div>
        </>
      )}
      {adding && <ExpenseForm access={access} />}
    </main>
  );
}
