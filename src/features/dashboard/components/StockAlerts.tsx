import { Link } from 'react-router';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
type Alert = {
  id: string;
  name: string;
  base_unit: string;
  reorder_point: number;
  inventory_balances: { qty: number };
};
const features = tableFeatures({});
const helper = createColumnHelper<typeof features, Alert>();
const columns = helper.columns([
  helper.accessor('name', {
    header: 'Item',
    cell: ({ row }) => (
      <Link
        className="text-primary-solid underline"
        to={`/inventory/${row.original.id}`}
      >
        {row.original.name}
      </Link>
    ),
  }),
  helper.accessor((row) => row.inventory_balances.qty, {
    id: 'stock',
    header: 'On hand',
    cell: ({ row }) =>
      `${row.original.inventory_balances.qty} ${row.original.base_unit}`,
  }),
  helper.accessor('reorder_point', {
    header: 'Threshold',
    cell: ({ row }) =>
      `${row.original.reorder_point} ${row.original.base_unit}`,
  }),
]);
export function StockAlerts({ rows }: { rows: Alert[] }) {
  const table = useTable({ features, columns, data: rows });
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            {table.getHeaderGroups()[0]?.headers.map((header) => (
              <th key={header.id} className="p-3">
                <table.FlexRender header={header} />
              </th>
            ))}
          </tr>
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
