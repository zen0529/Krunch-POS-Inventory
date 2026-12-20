import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { useInventoryItem } from '../hooks/use-inventory';
import { itemSchema } from '../schemas';
import { ItemEditor } from '../components/ItemEditor';
import { StockForm } from '../components/StockForm';
import { StockCount } from '../components/StockCount';
import { MovementHistory } from '../components/MovementHistory';
import { ItemRecipeUsage } from '../components/ItemRecipeUsage';

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 4,
});
export function ItemPage() {
  const access = useOutletContext<StoreAccess>();
  const { itemId } = useParams();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link to="/">Return to workspace</Link>
      </main>
    );
  if (!itemId || !/^[0-9a-f-]{36}$/i.test(itemId))
    return (
      <main className="p-6">
        <h1>Item not found</h1>
        <Link to="/inventory">Return to inventory</Link>
      </main>
    );
  return <OwnerItem key={itemId} access={access} itemId={itemId} />;
}
function OwnerItem({
  access,
  itemId,
}: {
  access: StoreAccess;
  itemId: string;
}) {
  const [editing, setEditing] = useState(false);
  const query = useInventoryItem(access, itemId);
  const item = query.data;
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <Link to="/inventory" className="text-primary-solid underline">
        Back to inventory
      </Link>
      {query.isPending && <p role="status">Loading item…</p>}
      {query.error && (
        <>
          <p role="alert">{query.error.message}</p>
          <Button onClick={() => void query.refetch()}>Retry item</Button>
        </>
      )}
      {item && (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold">{item.name}</h1>
              <p className="mt-2 text-muted-foreground">
                {item.sku} · {item.type} · {item.active ? 'Active' : 'Archived'}
              </p>
            </div>
            <Button variant="outline" onClick={() => setEditing(!editing)}>
              {editing ? 'Close editor' : 'Edit item'}
            </Button>
          </header>
          {query.isFetching && <p role="status">Refreshing stock…</p>}
          <dl className="grid gap-4 sm:grid-cols-3">
            {[
              ['On hand', `${item.inventory_balances.qty} ${item.base_unit}`],
              [
                'Stock value',
                peso.format(item.inventory_balances.inventory_value),
              ],
              [
                'Current / last known cost',
                `${peso.format(item.inventory_balances.last_known_unit_cost)} / ${item.base_unit}`,
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-border bg-surface p-5"
              >
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-2 text-2xl font-bold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {editing && (
            <section className="rounded-lg border border-border bg-surface p-5">
              <ItemEditor
                key={`${item.id}:${item.updated_at}`}
                access={access}
                itemId={item.id}
                posted={item.inventory_balances.version > 0}
                initial={itemSchema.parse({
                  name: item.name,
                  sku: item.sku,
                  type: item.type,
                  baseUnit: item.base_unit,
                  reorderPoint: String(item.reorder_point),
                  active: item.active,
                  conversions: item.item_unit_conversions.map((unit) => ({
                    label: unit.label,
                    factor: String(unit.factor_to_base_unit),
                  })),
                })}
                onSaved={() => setEditing(false)}
              />
            </section>
          )}
          <>
            <section className="rounded-lg border border-border bg-surface p-5">
              <StockForm
                access={access}
                itemId={itemId}
                baseUnit={item.base_unit}
                enabled={item.active}
              />
            </section>
            <section className="rounded-lg border border-border bg-surface p-5">
              <StockCount
                access={access}
                itemId={itemId}
                baseUnit={item.base_unit}
                enabled={item.active}
              />
            </section>
          </>
          <ItemRecipeUsage access={access} itemId={itemId} />
          <section className="rounded-lg border border-border bg-surface p-5">
            <MovementHistory
              access={access}
              itemId={itemId}
              unit={item.base_unit}
            />
          </section>
        </>
      )}
    </main>
  );
}
