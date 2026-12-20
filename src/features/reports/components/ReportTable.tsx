import { useMemo } from 'react';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import type { ReportKind, ReportRow } from '../types';
import { reportColumns, formatReportValue } from '../utils/reports';
const features = tableFeatures({});
const helper = createColumnHelper<typeof features, ReportRow>();
export function ReportTable({
  kind,
  rows,
  compact = false,
}: {
  kind: ReportKind | 'ingredients';
  rows: ReportRow[];
  compact?: boolean;
}) {
  const columns = useMemo(
    () =>
      helper.columns(
        reportColumns(kind)
          .filter(
            (column) =>
              !compact ||
              ['product', 'variant', 'flavor', 'units', 'net_sales'].includes(
                column.key,
              ),
          )
          .map((column) =>
            helper.accessor((row) => row[column.key], {
              id: column.key,
              header: column.label,
              cell: (context) => formatReportValue(column, context.getValue()),
            }),
          ),
      ),
    [kind, compact],
  );
  const table = useTable({ features, columns, data: rows });
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-muted">
          <tr>
            {table.getHeaderGroups()[0]?.headers.map((header) => (
              <th key={header.id} className="whitespace-nowrap p-3">
                <table.FlexRender header={header} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className="border-t border-border">
              {row.getAllCells().map((cell) => (
                <td key={cell.id} className="max-w-80 p-3 break-words">
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <p className="p-5 text-muted-foreground">
          No activity matches these dates.
        </p>
      )}
    </div>
  );
}
