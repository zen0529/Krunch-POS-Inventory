import { useState } from 'react';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { useBatches } from '../hooks/use-production';
import { Button } from '@/components/ui/button';

type BatchRow = NonNullable<
  ReturnType<typeof useBatches>['data']
>['rows'][number];
const features = tableFeatures({});
const helper = createColumnHelper<typeof features, BatchRow>();
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const date = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
});
const columns = helper.columns([
  helper.accessor('document_no', { header: 'Batch #' }),
  helper.accessor('inventory_items.name', { header: 'Prepared item' }),
  helper.accessor('recipe_version', { header: 'Recipe version' }),
  helper.accessor('planned_qty', {
    header: 'Planned yield',
    cell: ({ row }) =>
      `${row.original.planned_qty} ${row.original.output_unit_snapshot}`,
  }),
  helper.accessor('actual_yield_qty', {
    header: 'Actual yield',
    cell: ({ row }) =>
      `${row.original.actual_yield_qty} ${row.original.output_unit_snapshot}`,
  }),
  helper.accessor('actual_total_cost', {
    header: 'Input cost',
    cell: ({ row }) => peso.format(row.original.actual_total_cost),
  }),
  helper.accessor('status', { header: 'Result' }),
  helper.accessor('posted_at', {
    header: 'Posted (Manila)',
    cell: ({ row }) => date.format(new Date(row.original.posted_at)),
  }),
]);
export function BatchHistory({ rows }: { rows: BatchRow[] }) {
  const table = useTable({ features, columns, data: rows });
  const [selected, setSelected] = useState('');
  const batch = rows.find((row) => row.id === selected);
  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-muted">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <th key={header.id} className="p-3">
                    <table.FlexRender header={header} />
                  </th>
                ))}
                <th className="p-3">Details</th>
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-t border-border">
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className="p-3">
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
                <td className="p-3">
                  <Button
                    variant="outline"
                    onClick={() => setSelected(row.original.id)}
                  >
                    View batch {row.original.document_no}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {batch && (
        <section className="space-y-3 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-lg font-bold">Batch {batch.document_no}</h2>
          <p>
            Posted by{' '}
            {batch.store_memberships?.profiles?.display_name ?? batch.actor}
          </p>
          <p>{batch.reason}</p>
          <h3 className="font-semibold">Actual input snapshots</h3>
          {batch.production_batch_inputs.map((input) => (
            <p key={input.item_id}>
              {input.inventory_items?.name} · {input.actual_qty}{' '}
              {input.base_unit_snapshot} · {peso.format(input.cost_snapshot)}
            </p>
          ))}
          <p className="text-sm text-muted-foreground">
            Finalized batches cannot be edited. Record a reasoned inventory
            adjustment referencing this batch for corrections; preserve the
            original history.
          </p>
        </section>
      )}
    </div>
  );
}
