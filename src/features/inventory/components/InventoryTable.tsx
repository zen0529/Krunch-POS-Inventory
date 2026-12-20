import { Link } from 'react-router';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { InventoryItem } from '../types';

const features = tableFeatures({});
const helper = createColumnHelper<typeof features, InventoryItem>();
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 4,
});
const columns = helper.columns([
  helper.accessor('name', {
    header: 'Item',
    cell: ({ row }) => (
      <Link
        className="font-semibold underline decoration-border underline-offset-4"
        to={`/inventory/${row.original.id}`}
      >
        {row.original.name}
        <span className="block text-xs font-normal text-muted-foreground">
          {row.original.sku}
        </span>
      </Link>
    ),
  }),
  helper.accessor('type', { header: 'Type' }),
  helper.accessor((row) => row.inventory_balances.qty, {
    id: 'qty',
    header: 'On hand',
    cell: ({ row }) =>
      `${row.original.inventory_balances.qty.toLocaleString('en-PH', { maximumFractionDigits: 6 })} ${row.original.base_unit}`,
  }),
  helper.accessor((row) => row.inventory_balances.last_known_unit_cost, {
    id: 'cost',
    header: 'Average cost / base unit',
    cell: ({ row }) =>
      peso.format(row.original.inventory_balances.last_known_unit_cost),
  }),
  helper.accessor((row) => row.inventory_balances.inventory_value, {
    id: 'value',
    header: 'Stock value',
    cell: ({ row }) =>
      peso.format(row.original.inventory_balances.inventory_value),
  }),
  helper.accessor('reorder_point', { header: 'Reorder at' }),
  helper.display({
    id: 'status',
    header: 'Stock status',
    cell: ({ row }) => {
      const item = row.original;
      const qty = item.inventory_balances.qty;
      return (
        <span
          className={`whitespace-nowrap rounded-full bg-surface-muted px-3 py-1 text-sm font-medium ${qty === 0 ? 'text-danger' : qty <= item.reorder_point ? 'text-warning' : 'text-success'}`}
        >
          {qty === 0
            ? 'Out of stock'
            : qty <= item.reorder_point
              ? 'Low stock'
              : 'In stock'}
        </span>
      );
    },
  }),
]);
export function InventoryTable({ rows }: { rows: InventoryItem[] }) {
  const table = useTable({ features, columns, data: rows });
  return (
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
            <tr className="border-t border-border" key={row.id}>
              {row.getAllCells().map((cell) => (
                <td className="px-4 py-4" key={cell.id}>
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
