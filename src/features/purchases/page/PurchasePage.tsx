import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { usePurchase } from '../hooks/use-purchases';
import { PurchaseEditor } from '../components/PurchaseEditor';
import { PurchasePosting } from '../components/PurchasePosting';
import { SupplierPayment } from '../components/SupplierPayment';
import { PurchaseReturn } from '../components/PurchaseReturn';
import { PurchaseHistory } from '../components/PurchaseHistory';
import { PurchaseReversal } from '../components/PurchaseReversal';

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  maximumFractionDigits: 8,
});
const date = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  dateStyle: 'medium',
  timeStyle: 'short',
});
export function PurchasePage() {
  const access = useOutletContext<StoreAccess>();
  const { purchaseId } = useParams();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link to="/">Return to workspace</Link>
      </main>
    );
  if (!purchaseId || !/^[0-9a-f-]{36}$/i.test(purchaseId))
    return (
      <main className="p-6">
        <h1>Purchase not found</h1>
        <Link to="/purchases">Return to purchases</Link>
      </main>
    );
  return (
    <OwnerPurchase key={purchaseId} access={access} purchaseId={purchaseId} />
  );
}
function OwnerPurchase({
  access,
  purchaseId,
}: {
  access: StoreAccess;
  purchaseId: string;
}) {
  const [editing, setEditing] = useState(false);
  const query = usePurchase(access, purchaseId);
  const purchase = query.data;
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <Link className="text-primary-solid underline" to="/purchases">
        Back to purchases
      </Link>
      {query.isPending && <p role="status">Loading purchase…</p>}
      {query.error && (
        <>
          <p role="alert">{query.error.message}</p>
          <Button onClick={() => void query.refetch()}>Retry purchase</Button>
        </>
      )}
      {purchase && (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold">
                PO-{String(purchase.document_no).padStart(5, '0')}
              </h1>
              <p className="mt-2 text-muted-foreground">
                {purchase.suppliers?.name} · {purchase.status} ·{' '}
                {purchase.supplier_reference}
              </p>
            </div>
            {purchase.status === 'draft' && (
              <Button variant="outline" onClick={() => setEditing(!editing)}>
                {editing ? 'Close draft editor' : 'Edit draft'}
              </Button>
            )}
          </header>
          {query.isFetching && <p role="status">Refreshing purchase…</p>}
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Receipt total', purchase.total_minor],
              ['Net supplier payments', purchase.paid_minor],
              [
                'Outstanding payable',
                purchase.status === 'draft' ? null : purchase.outstanding_minor,
              ],
              ['Supplier credit available', purchase.supplier_credit_minor],
            ].map(([label, value]) => (
              <div
                className="rounded-lg border border-border bg-surface p-4"
                key={String(label)}
              >
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="mt-2 text-xl font-bold tabular-nums">
                  {value == null
                    ? 'Not posted'
                    : peso.format(Number(value) / 100)}
                </dd>
              </div>
            ))}
          </dl>
          <section className="space-y-3 rounded-lg border border-border bg-surface p-5">
            <h2 className="text-lg font-semibold">Received items</h2>
            <p className="text-sm text-muted-foreground">
              Receipt date: {purchase.receipt_date}.{' '}
              {purchase.posted_at
                ? `Posted: ${date.format(new Date(purchase.posted_at))}`
                : 'Draft: stock has not been received.'}
            </p>
            {purchase.purchase_items.map((line) => (
              <div
                key={line.item_id}
                className="flex flex-wrap justify-between gap-3 border-t border-border py-3"
              >
                <div>
                  <Link
                    className="font-semibold underline"
                    to={`/inventory/${line.item_id}`}
                  >
                    {line.inventory_items.name}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {line.entered_qty} {line.entered_unit} ×{' '}
                    {line.conversion_snapshot} = {line.base_qty}{' '}
                    {line.inventory_items.base_unit}
                  </p>
                </div>
                <span className="tabular-nums">
                  {peso.format(line.line_total_minor / 100)}
                </span>
              </div>
            ))}
            {purchase.notes && <p>{purchase.notes}</p>}
          </section>
          {purchase.status === 'draft' && (
            <>
              {editing && (
                <section className="rounded-lg border border-border bg-surface p-5">
                  <PurchaseEditor
                    key={purchase.version}
                    access={access}
                    id={purchaseId}
                    version={purchase.version ?? 0}
                    initial={{
                      supplierId: purchase.supplier_id ?? '',
                      reference: purchase.supplier_reference ?? '',
                      receiptDate: purchase.receipt_date ?? '',
                      notes: purchase.notes ?? '',
                      lines: purchase.purchase_items.map((line) => ({
                        itemId: line.item_id,
                        quantity: String(line.entered_qty),
                        unit: line.entered_unit,
                        cost: (line.line_total_minor / 100).toFixed(2),
                        zeroAcknowledged: line.line_total_minor === 0,
                      })),
                    }}
                    onSaved={() => setEditing(false)}
                  />
                </section>
              )}
            </>
          )}
          <section className="space-y-6 rounded-lg border border-border bg-surface p-5">
            <PurchasePosting
              access={access}
              purchaseId={purchaseId}
              version={purchase.version ?? 0}
              enabled={purchase.status === 'draft' && !editing}
            />
            <PurchaseReversal
              access={access}
              purchaseId={purchaseId}
              enabled={
                purchase.status === 'posted' &&
                !purchase.paymentCount &&
                !purchase.returnCount
              }
            />
            <SupplierPayment
              access={access}
              purchaseId={purchaseId}
              enabled={purchase.status === 'posted'}
            />
            <PurchaseReturn
              access={access}
              purchaseId={purchaseId}
              enabled={purchase.status === 'posted'}
              items={purchase.purchase_items.map((line) => ({
                id: line.item_id,
                name: line.inventory_items.name,
                unit: line.inventory_items.base_unit,
              }))}
            />
          </section>
          <PurchaseHistory access={access} purchaseId={purchaseId} />
        </>
      )}
    </main>
  );
}
