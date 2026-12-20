import { useState } from 'react';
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
import { toast } from 'sonner';
import { csv } from '@/lib/csv';
import { useMovements, useExportMovements } from '../hooks/use-inventory';
import type { MovementExport } from '../types';

const date = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  dateStyle: 'medium',
  timeStyle: 'short',
});
const money = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 8,
});
const features = tableFeatures({});
const helper = createColumnHelper<
  typeof features,
  Tables<'inventory_movements'>
>();
const columns = helper.columns([
  helper.accessor('posted_at', {
    header: 'Posted (Manila)',
    cell: ({ row }) => date.format(new Date(row.original.posted_at)),
  }),
  helper.accessor('movement_type', {
    header: 'Movement',
    cell: ({ row }) => row.original.movement_type.replaceAll('_', ' '),
  }),
  helper.accessor('signed_qty', { header: 'Base quantity' }),
  helper.accessor('signed_value', {
    header: 'Value (PHP)',
    cell: ({ row }) => money.format(row.original.signed_value),
  }),
  helper.accessor('reason', { header: 'Reason' }),
]);
const empty: Tables<'inventory_movements'>[] = [];
export function MovementHistory({
  access,
  itemId,
  unit,
}: {
  access: StoreAccess;
  itemId: string;
  unit: string;
}) {
  const [page, setPage] = useState(0);
  const [from, setFrom] = useState('');
  const [through, setThrough] = useState('');
  const [kind, setKind] = useState('');
  const filters = { page, from, through, kind };
  const query = useMovements(access, itemId, filters);
  const exporting = useExportMovements();
  const rows = query.data?.rows ?? empty;
  const table = useTable({ features, columns, data: rows });
  function download(exported: MovementExport[]) {
    const output = csv([
      [
        'Posted (Asia/Manila)',
        'Movement',
        `Quantity (${unit})`,
        'Value (PHP)',
        'Reason',
      ],
      ...exported.map((row) => [
        date.format(new Date(row.posted_at)),
        row.movement_type,
        row.signed_qty,
        row.signed_value,
        row.reason,
      ]),
    ]);
    const url = URL.createObjectURL(
      new Blob(['\uFEFF', output], { type: 'text/csv;charset=utf-8' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'stock-movements.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`${exported.length} movements exported.`);
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Stock movements</h2>
        <Button
          variant="outline"
          disabled={exporting.isPending || !query.data?.total}
          onClick={() =>
            exporting.mutate(
              { storeId: access.storeId, itemId, filters },
              { onSuccess: download },
            )
          }
        >
          {exporting.isPending
            ? 'Exporting…'
            : 'Export filtered movements (CSV)'}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          Movement date from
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
          Movement date through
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
        <label>
          Movement type
          <Select
            value={kind}
            onChange={(event) => {
              setKind(event.target.value);
              setPage(0);
            }}
          >
            <option value="">All movements</option>
            {[
              'opening',
              'purchase_receipt',
              'purchase_return',
              'wastage',
              'adjustment_in',
              'adjustment_out',
              'reversal',
            ].map((type) => (
              <option key={type} value={type}>
                {type.replaceAll('_', ' ')}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {exporting.error && (
        <p role="alert" className="text-danger">
          Export failed: {exporting.error.message}
        </p>
      )}
      {query.isFetching && <p role="status">Refreshing movements…</p>}
      {query.error && (
        <>
          <p role="alert">{query.error.message}</p>
          <Button onClick={() => void query.refetch()}>Retry history</Button>
        </>
      )}
      {query.data && !rows.length && <p>No stock movements recorded.</p>}
      {!!rows.length && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="bg-surface-muted">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => (
                    <th className="px-3 py-3" key={header.id}>
                      <table.FlexRender header={header} />
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr className="border-t border-border" key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <td className="px-3 py-3" key={cell.id}>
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
          Previous movements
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
          Next movements
        </Button>
      </div>
    </section>
  );
}
