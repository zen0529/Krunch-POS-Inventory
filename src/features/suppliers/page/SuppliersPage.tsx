import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { Tables } from '@/types/database';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useSuppliers } from '../hooks/use-suppliers';
import { SupplierEditor } from '../components/SupplierEditor';

const features = tableFeatures({});
type SupplierRow = NonNullable<
  ReturnType<typeof useSuppliers>['data']
>['rows'][number];
const helper = createColumnHelper<typeof features, SupplierRow>();
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const columns = helper.columns([
  helper.accessor('name', { header: 'Supplier' }),
  helper.accessor('contact', { header: 'Contact person' }),
  helper.accessor('phone', { header: 'Phone' }),
  helper.accessor('email', { header: 'Email' }),
  helper.accessor('outstanding_minor', {
    header: 'Outstanding',
    cell: ({ row }) => peso.format(row.original.outstanding_minor / 100),
  }),
  helper.accessor('supplier_credit_minor', {
    header: 'Supplier credit',
    cell: ({ row }) => peso.format(row.original.supplier_credit_minor / 100),
  }),
]);
const empty: SupplierRow[] = [];
export function SuppliersPage() {
  const access = useOutletContext<StoreAccess>();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link to="/">Return to workspace</Link>
      </main>
    );
  return <OwnerSuppliers access={access} />;
}
function OwnerSuppliers({ access }: { access: StoreAccess }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [active, setActive] = useState(true);
  const [selected, setSelected] = useState<Tables<'suppliers'> | 'new' | null>(
    null,
  );
  const query = useSuppliers(access, search, page, active);
  const table = useTable({
    features,
    columns,
    data: query.data?.rows ?? empty,
  });
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <Link to="/purchases" className="text-primary-solid underline">
        Back to purchases
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Suppliers</h1>
          <p className="mt-2 text-muted-foreground">
            Manage supplier contacts and purchasing relationships.
          </p>
        </div>
        <Button onClick={() => setSelected('new')}>Add supplier</Button>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Search suppliers
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Status
          <Select
            value={String(active)}
            onChange={(event) => {
              setActive(event.target.value === 'true');
              setPage(0);
            }}
          >
            <option value="true">Active</option>
            <option value="false">Archived</option>
          </Select>
        </label>
      </div>
      {query.isFetching && <p role="status">Refreshing suppliers…</p>}
      {query.error && (
        <>
          <p role="alert">{query.error.message}</p>
          <Button onClick={() => void query.refetch()}>Retry suppliers</Button>
        </>
      )}
      {query.data && !query.data.rows.length && (
        <p>
          No matching suppliers. Add your first supplier or change the filters.
        </p>
      )}
      {!!query.data?.rows.length && (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th className="px-4 py-3" key={header.id}>
                      <table.FlexRender header={header} />
                    </th>
                  ))}
                  <th className="px-4 py-3">Manage</th>
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                  <td className="px-4 py-3">
                    <Button
                      variant="outline"
                      onClick={() => setSelected(row.original)}
                    >
                      Edit {row.original.name}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          disabled={!page || query.isFetching}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <span>Page {page + 1}</span>
        <Button
          variant="outline"
          disabled={
            query.isFetching ||
            !query.data ||
            (page + 1) * 20 >= query.data.total
          }
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
      {selected && (
        <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {selected === 'new' ? 'New supplier' : selected.name}
            </h2>
            {selected !== 'new' && (
              <Button asChild variant="outline">
                <Link to={`/purchases?supplier=${selected.id}`}>
                  View supplier purchases
                </Link>
              </Button>
            )}
            <Button variant="ghost" onClick={() => setSelected(null)}>
              Close editor
            </Button>
          </div>
          <SupplierEditor
            key={selected === 'new' ? 'new' : selected.id}
            access={access}
            id={selected === 'new' ? undefined : selected.id}
            initial={selected === 'new' ? undefined : selected}
            onSaved={() => setSelected(null)}
          />
        </section>
      )}
    </main>
  );
}
