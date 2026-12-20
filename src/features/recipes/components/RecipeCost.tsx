import { useState } from 'react';
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { Input } from '@/components/ui/input';
import type { RecipeDetail } from '../types';

const features = tableFeatures({});
const helper = createColumnHelper<
  typeof features,
  RecipeDetail['lines'][number]
>();
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const columns = helper.columns([
  helper.accessor('item_name', { header: 'Ingredient' }),
  helper.accessor('base_qty', {
    header: 'Normalized quantity',
    cell: ({ row }) =>
      `${row.original.base_qty} ${row.original.base_unit_snapshot}`,
  }),
  helper.accessor('unit_cost', {
    header: 'Cost / base unit',
    cell: ({ row }) =>
      row.original.cost_known
        ? `₱${Number(row.original.unit_cost).toFixed(8)}`
        : 'Unknown',
  }),
  helper.accessor('estimated_cost', {
    header: 'Estimated cost',
    cell: ({ row }) =>
      row.original.cost_known
        ? peso.format(Number(row.original.estimated_cost))
        : 'Unknown',
  }),
]);
export function RecipeCost({ recipe }: { recipe: RecipeDetail }) {
  const [margin, setMargin] = useState('');
  const table = useTable({ features, columns, data: recipe.lines });
  const known =
    recipe.lines.length > 0 &&
    recipe.lines.every((line) => line.cost_known && line.item_active);
  const total = recipe.lines.reduce(
    (sum, line) => sum + Number(line.estimated_cost),
    0,
  );
  const perYield = total / recipe.yield_base_qty;
  const price = recipe.product_variants?.price_minor;
  const servings = Math.min(
    ...recipe.lines.map((line) =>
      Math.floor(
        (Number(line.on_hand) * recipe.yield_base_qty) / Number(line.base_qty),
      ),
    ),
  );
  return (
    <section className="space-y-4">
      <div className="overflow-x-auto rounded-lg border border-border">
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
      {!known && (
        <p role="alert" className="text-danger">
          Cost is incomplete: an ingredient has no valuation history or is
          archived. Receive valued stock or explicitly acknowledge zero
          valuation before relying on this estimate.
        </p>
      )}
      <div className="grid gap-4 rounded-lg bg-surface-muted p-5 sm:grid-cols-2">
        <p>
          Estimated recipe cost:{' '}
          <strong>{known ? peso.format(total) : 'Unknown'}</strong>
        </p>
        <p>
          Per {recipe.kind === 'sale' ? 'serving' : recipe.output_unit_snapshot}
          : <strong>{known ? peso.format(perYield) : 'Unknown'}</strong>
        </p>
        {price != null && (
          <>
            <p>
              Selling price: <strong>{peso.format(price / 100)}</strong>
            </p>
            <p>
              Estimated gross profit:{' '}
              <strong>
                {known ? peso.format(price / 100 - perYield) : 'Unknown'}
              </strong>
            </p>
            <p>
              Estimated gross margin:{' '}
              <strong>
                {known && price > 0
                  ? `${((1 - perYield / (price / 100)) * 100).toFixed(2)}%`
                  : 'Unavailable'}
              </strong>
            </p>
            <p>
              Availability estimate:{' '}
              {Number.isFinite(servings) &&
              recipe.lines.every((line) => line.item_active)
                ? servings
                : 0}{' '}
              servings
            </p>
          </>
        )}
        <label>
          Target margin (%)
          <Input
            aria-label="Target margin (%)"
            type="number"
            min="0"
            max="99.99"
            step="0.01"
            value={margin}
            onChange={(event) => setMargin(event.target.value)}
          />
        </label>
        <p>
          Suggested price /{' '}
          {recipe.kind === 'sale' ? 'serving' : recipe.output_unit_snapshot}:{' '}
          <strong>
            {known &&
            margin !== '' &&
            Number(margin) >= 0 &&
            Number(margin) < 100
              ? peso.format(perYield / (1 - Number(margin) / 100))
              : 'Enter a margin below 100%'}
          </strong>
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        Current costs are estimates. Stock is committed only by checkout or
        production; historical costs retain their posted snapshots.
      </p>
    </section>
  );
}
