import { useState } from 'react';
import { Link, useOutletContext, useNavigate } from 'react-router';
import { Plus, RefreshCw } from 'lucide-react';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useInventory } from '../hooks/use-inventory';
import { InventoryTable } from '../components/InventoryTable';
import { ItemEditor } from '../components/ItemEditor';
import { inventoryPageSize, type InventoryFilters } from '../types';

export function InventoryPage() {
  const access = useOutletContext<StoreAccess>();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link to="/">Return to workspace</Link>
      </main>
    );
  return <OwnerInventory access={access} />;
}
function OwnerInventory({ access }: { access: StoreAccess }) {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [filters, setFilters] = useState<InventoryFilters>({
    search: '',
    type: '',
    status: '',
    active: true,
    page: 0,
    sort: 'name',
    ascending: true,
  });
  const query = useInventory(access, filters);
  const change = (value: Partial<InventoryFilters>) =>
    setFilters({ ...filters, ...value, page: 0 });
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Inventory</h1>
          <p className="mt-2 text-muted-foreground">
            Manage ingredients, measured units and stock levels.
          </p>
        </div>
        <Button onClick={() => setAdding(!adding)}>
          <Plus size={18} />
          {adding ? 'Close item editor' : 'Add item'}
        </Button>
      </header>
      {adding && (
        <section className="rounded-lg border border-border bg-surface p-5">
          <h2 className="mb-4 text-xl font-semibold">New inventory item</h2>
          <ItemEditor
            access={access}
            onSaved={(id) => navigate(`/inventory/${id}`)}
          />
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-sm">
          Search items
          <Input
            value={filters.search}
            onChange={(e) => change({ search: e.target.value })}
          />
        </label>
        <label className="text-sm">
          Type
          <Select
            value={filters.type}
            onChange={(e) => change({ type: e.target.value })}
          >
            <option value="">All types</option>
            <option value="raw">Raw ingredients</option>
            <option value="prepared">Prepared stock</option>
            <option value="packaging">Packaging</option>
          </Select>
        </label>
        <label className="text-sm">
          Stock status
          <Select
            value={filters.status}
            onChange={(e) => change({ status: e.target.value })}
          >
            <option value="">All stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </Select>
        </label>
        <label className="text-sm">
          Availability
          <Select
            value={String(filters.active)}
            onChange={(e) => change({ active: e.target.value === 'true' })}
          >
            <option value="true">Active items</option>
            <option value="false">Archived items</option>
          </Select>
        </label>
        <label className="text-sm">
          Sort
          <Select
            value={`${filters.sort}:${filters.ascending}`}
            onChange={(e) => {
              const [sort, ascending] = e.target.value.split(':');
              change({
                sort: sort as 'name' | 'sku',
                ascending: ascending === 'true',
              });
            }}
          >
            <option value="name:true">Name A–Z</option>
            <option value="name:false">Name Z–A</option>
            <option value="sku:true">SKU A–Z</option>
          </Select>
        </label>
      </div>
      <div className="flex items-center justify-between">
        <p role="status" className="text-sm text-muted-foreground">
          {query.isFetching
            ? 'Refreshing inventory…'
            : `${query.data?.total ?? 0} items`}
        </p>
        <Button
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          <RefreshCw size={16} />
          Refresh
        </Button>
      </div>
      {query.error && (
        <p role="alert" className="text-danger">
          Inventory could not be refreshed: {query.error.message}. Displayed
          data may be stale.
        </p>
      )}
      {query.isPending && <p role="status">Loading inventory…</p>}
      {query.data &&
        (query.data.rows.length ? (
          <InventoryTable rows={query.data.rows} />
        ) : (
          <section className="rounded-lg border border-border bg-surface p-8">
            <h2 className="font-semibold">No matching inventory items</h2>
            <p className="mt-2 text-muted-foreground">
              Add your measured ingredients or change the filters.
            </p>
          </section>
        ))}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          disabled={!filters.page || query.isFetching}
          onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
        >
          Previous
        </Button>
        <span>Page {filters.page + 1}</span>
        <Button
          variant="outline"
          disabled={
            query.isFetching ||
            !query.data ||
            (filters.page + 1) * inventoryPageSize >= query.data.total
          }
          onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
        >
          Next
        </Button>
      </div>
    </main>
  );
}
