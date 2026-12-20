import { Link } from 'react-router';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { useExpenses } from '../hooks/use-expenses';
type Row = NonNullable<ReturnType<typeof useExpenses>['data']>['rows'][number];
const features = tableFeatures({});
const helper = createColumnHelper<typeof features, Row>();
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
  helper.accessor('expense_no', {
    header: 'Expense #',
    cell: ({ row }) => (
      <Link className="underline" to={`/expenses/${row.original.id}`}>
        Expense {row.original.expense_no}
      </Link>
    ),
  }),
  helper.accessor('paid_at', {
    header: 'Paid (Manila)',
    cell: ({ row }) => date.format(new Date(row.original.paid_at ?? '')),
  }),
  helper.accessor('description', { header: 'Description' }),
  helper.accessor('category_name_snapshot', { header: 'Category' }),
  helper.accessor('classification', { header: 'Classification' }),
  helper.accessor('payment_method', { header: 'Payment' }),
  helper.accessor('amount_minor', {
    header: 'Paid amount',
    cell: ({ row }) => peso.format((row.original.amount_minor ?? 0) / 100),
  }),
  helper.accessor('status', { header: 'Status' }),
]);
export function ExpenseTable({ rows }: { rows: Row[] }) {
  const table = useTable({ features, columns, data: rows });
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-muted">
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th className="p-3" key={header.id}>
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
