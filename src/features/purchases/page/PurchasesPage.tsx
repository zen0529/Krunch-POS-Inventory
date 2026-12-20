import { useState } from 'react';
import {
  Link,
  useOutletContext,
  useNavigate,
  useSearchParams,
} from 'react-router';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { usePurchases } from '../hooks/use-purchases';
import { PurchaseEditor } from '../components/PurchaseEditor';

type PurchaseRow = NonNullable<
  ReturnType<typeof usePurchases>['data']
>['rows'][number];
const features = tableFeatures({});
const helper = createColumnHelper<typeof features, PurchaseRow>();
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const columns = helper.columns([
  helper.accessor('document_no', {
    header: 'Purchase',
    cell: ({ row }) => (
      <Link
        className="font-semibold text-primary-solid underline"
        to={`/purchases/${row.original.id}`}
      >
        PO-{String(row.original.document_no).padStart(5, '0')}
      </Link>
    ),
  }),
  helper.accessor((row) => row.suppliers?.name, {
    id: 'supplier',
    header: 'Supplier',
  }),
  helper.accessor('supplier_reference', { header: 'Reference' }),
  helper.accessor('receipt_date', { header: 'Receipt date' }),
  helper.accessor('total_minor', {
    header: 'Received total',
    cell: ({ row }) => peso.format((row.original.total_minor ?? 0) / 100),
  }),
  helper.accessor('paid_minor', {
    header: 'Net paid',
    cell: ({ row }) => peso.format((row.original.paid_minor ?? 0) / 100),
  }),
  helper.accessor('outstanding_minor', {
    header: 'Outstanding',
    cell: ({ row }) =>
      row.original.status === 'draft'
        ? 'Not posted'
        : peso.format((row.original.outstanding_minor ?? 0) / 100),
  }),
  helper.accessor('status', { header: 'Status' }),
]);
const empty: PurchaseRow[] = [];
export function PurchasesPage() {
  const access = useOutletContext<StoreAccess>();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link to="/">Return to workspace</Link>
      </main>
    );
  return <OwnerPurchases access={access} />;
}
function OwnerPurchases({ access }: { access: StoreAccess }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const [adding, setAdding] = useState(false);
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const [params, setParams] = useSearchParams();
  const supplierId = params.get('supplier') ?? '';
  const query = usePurchases(access, {
    search,
    page,
    status,
    supplierId,
    from,
    through,
  });
  const table = useTable({
    features,
    columns,
    data: query.data?.rows ?? empty,
  });
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Purchases</h1>
          <p className="mt-2 text-muted-foreground">
            Receive stock, record supplier payments and track returns.
          </p>
        </div>
        <div className="flex gap-3">
          <Button asChild variant="outline">
            <Link to="/suppliers">Suppliers</Link>
          </Button>
          <Button onClick={() => setAdding(!adding)}>
            {adding ? 'Close purchase editor' : 'New purchase'}
          </Button>
        </div>
      </header>
      {adding && (
        <section className="rounded-lg border border-border bg-surface p-5">
          <h2 className="mb-4 text-xl font-semibold">New purchase</h2>
          <PurchaseEditor
            access={access}
            onSaved={(id) => navigate(`/purchases/${id}`)}
          />
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Search supplier, reference or PO number
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Purchase status
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            <option value="">All purchases</option>
            <option value="draft">Drafts</option>
            <option value="posted">Posted</option>
            <option value="outstanding">Outstanding</option>
          </Select>
        </label>
        <label>
          Receipt date from
          <Input
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Receipt date through
          <Input
            type="date"
            min={from}
            value={through}
            onChange={(event) => {
              setThrough(event.target.value);
              setPage(0);
            }}
          />
        </label>
      </div>
      {supplierId && (
        <Button
          variant="outline"
          onClick={() => {
            setParams({});
            setPage(0);
          }}
        >
          Clear selected supplier
        </Button>
      )}
      {query.isFetching && <p role="status">Refreshing purchases…</p>}
      {query.error && (
        <>
          <p role="alert">{query.error.message}</p>
          <Button onClick={() => void query.refetch()}>Retry purchases</Button>
        </>
      )}
      {query.data && !query.data.rows.length && (
        <p>
          No matching purchases. Add a supplier and inventory item, then create
          a purchase.
        </p>
      )}
      {!!query.data?.rows.length && (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-surface-muted">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th className="whitespace-nowrap px-4 py-3" key={header.id}>
                      <table.FlexRender header={header} />
                    </th>
                  ))}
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
    </main>
  );
}
