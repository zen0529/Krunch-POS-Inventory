import { Link } from 'react-router';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { useOrders } from '../hooks/use-orders';
type Row = NonNullable<ReturnType<typeof useOrders>['data']>['rows'][number];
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
  helper.accessor('order_no', {
    header: 'Order #',
    cell: ({ row }) => (
      <Link className="underline" to={`/orders/${row.original.id}`}>
        Order {row.original.order_no}
      </Link>
    ),
  }),
  helper.accessor('paid_at', {
    header: 'Paid (Manila)',
    cell: ({ row }) => date.format(new Date(row.original.paid_at ?? '')),
  }),
  helper.accessor('store_memberships.profiles.display_name', {
    header: 'Cashier',
  }),
  helper.accessor('payments.method', { header: 'Recorded payment' }),
  helper.accessor('order_type', { header: 'Order type' }),
  helper.accessor('financial_status', {
    header: 'Financial status',
    cell: ({ row }) => row.original.financial_status?.replaceAll('_', ' '),
  }),
  helper.accessor('total_minor', {
    header: 'Paid total',
    cell: ({ row }) => peso.format((row.original.total_minor ?? 0) / 100),
  }),
]);
export function OrdersTable({ rows }: { rows: Row[] }) {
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
            <tr className="border-t border-border" key={row.id}>
              {row.getAllCells().map((cell) => (
                <td className="p-3" key={cell.id}>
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
