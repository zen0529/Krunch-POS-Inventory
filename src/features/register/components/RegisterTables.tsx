import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import type { useShifts, useRegisterMovements } from '../hooks/use-register';
type ShiftRow = NonNullable<
  ReturnType<typeof useShifts>['data']
>['rows'][number];
type MovementRow = NonNullable<
  ReturnType<typeof useRegisterMovements>['data']
>['rows'][number];
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const date = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
});
const features = tableFeatures({});
const shiftHelper = createColumnHelper<typeof features, ShiftRow>();
const shiftColumns = shiftHelper.columns([
  shiftHelper.accessor('document_no', { header: 'Shift #' }),
  shiftHelper.accessor('store_memberships.profiles.display_name', {
    header: 'Cashier',
  }),
  shiftHelper.accessor('opened_at', {
    header: 'Opened (Manila)',
    cell: ({ row }) => date.format(new Date(row.original.opened_at ?? '')),
  }),
  shiftHelper.accessor('status', { header: 'Status' }),
  shiftHelper.accessor('current_expected_minor', {
    header: 'Expected cash',
    cell: ({ row }) =>
      peso.format((row.original.current_expected_minor ?? 0) / 100),
  }),
  shiftHelper.accessor('difference_minor', {
    header: 'Closing difference',
    cell: ({ row }) =>
      row.original.difference_minor == null
        ? 'Open'
        : peso.format(row.original.difference_minor / 100),
  }),
]);
const movementHelper = createColumnHelper<typeof features, MovementRow>();
const movementColumns = movementHelper.columns([
  movementHelper.accessor('posted_at', {
    header: 'Posted (Manila)',
    cell: ({ row }) => date.format(new Date(row.original.posted_at)),
  }),
  movementHelper.accessor('kind', { header: 'Type' }),
  movementHelper.accessor('amount_minor', {
    header: 'Cash movement',
    cell: ({ row }) => peso.format(row.original.amount_minor / 100),
  }),
  movementHelper.accessor('reason', { header: 'Reason' }),
]);
export function ShiftHistory({
  rows,
  onSelect,
  locked,
}: {
  rows: ShiftRow[];
  onSelect: (id: string) => void;
  locked: boolean;
}) {
  const table = useTable({ features, columns: shiftColumns, data: rows });
  return (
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
                  disabled={locked}
                  onClick={() => {
                    if (row.original.id) onSelect(row.original.id);
                  }}
                >
                  View shift {row.original.document_no}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function CashLedger({ rows }: { rows: MovementRow[] }) {
  const table = useTable({ features, columns: movementColumns, data: rows });
  return (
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
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
