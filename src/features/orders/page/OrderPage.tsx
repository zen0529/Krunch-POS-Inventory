import { Link, useOutletContext, useParams } from 'react-router';
import { Printer } from 'lucide-react';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { useOrder, useOrderCost } from '../hooks/use-orders';
import { RefundForm } from '../components/RefundForm';
import { RefundHistory } from '../components/RefundHistory';
import { StockReturnForm } from '../components/StockReturnForm';
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const date = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
});
export function OrderPage() {
  const access = useOutletContext<StoreAccess>();
  const { orderId = '' } = useParams();
  const query = useOrder(access, orderId);
  const cost = useOrderCost(access, orderId);
  const order = query.data;
  return (
    <main className="space-y-5 p-5 sm:p-8">
      <div className="flex flex-wrap gap-3 print:hidden">
        <Button variant="outline" asChild>
          <Link to="/orders">Order history</Link>
        </Button>
        <Button asChild>
          <Link to="/pos">New order</Link>
        </Button>
        {order && (
          <Button variant="outline" onClick={() => window.print()}>
            <Printer size={18} />
            Print receipt
          </Button>
        )}
      </div>
      {query.isPending && <p role="status">Loading receipt…</p>}
      {query.error && (
        <p role="alert" className="text-danger">
          {query.error.message}
        </p>
      )}
      {order && (
        <>
          <article
            id="operational-receipt"
            className="max-w-xl space-y-4 rounded-lg border border-border bg-surface p-5"
          >
            <header className="text-center">
              {order.receipt?.logoUrl && (
                <img
                  src={order.receipt.logoUrl}
                  alt={`${order.receipt.name} logo`}
                  className="mx-auto max-h-16 max-w-48 object-contain"
                />
              )}
              <p className="text-xl font-extrabold">
                {order.receipt?.name ?? access.storeName}
              </p>
              {order.receipt?.address && (
                <p className="whitespace-pre-line">{order.receipt.address}</p>
              )}
              {order.receipt && (
                <p>
                  {[order.receipt.phone, order.receipt.email]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
              {order.receipt?.header && (
                <p className="whitespace-pre-line">{order.receipt.header}</p>
              )}
              <h1 className="text-2xl font-bold">Order {order.order_no}</h1>
              <p>Operational receipt · Not a tax invoice</p>
              <p>{date.format(new Date(order.paid_at))} (Manila)</p>
            </header>
            <p>
              Cashier:{' '}
              {order.store_memberships?.profiles?.display_name ??
                'Store operator'}
            </p>
            <p>Order type: {order.order_type}</p>
            <ul className="space-y-3">
              {order.order_items.map((item) => (
                <li className="border-b border-border pb-3" key={item.id}>
                  <p className="font-semibold">
                    {item.product_name} · {item.variant_name}
                  </p>
                  <p>
                    {[item.flavor, item.portion_size]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p>
                    {item.quantity} × {peso.format(item.unit_price_minor / 100)}
                  </p>
                  {item.discount_minor > 0 && (
                    <p>
                      Allocated discount:{' '}
                      {peso.format(item.discount_minor / 100)}
                    </p>
                  )}
                  <p className="text-right">
                    {peso.format(item.line_total_minor / 100)}
                  </p>
                </li>
              ))}
            </ul>
            <p>Subtotal: {peso.format(order.subtotal_minor / 100)}</p>
            <p>Discount: {peso.format(order.discount_minor / 100)}</p>
            <p className="text-xl font-bold">
              Paid total: {peso.format(order.total_minor / 100)}
            </p>
            <p>Recorded payment: {order.payments?.method}</p>
            {order.payments?.method === 'Cash' ? (
              <>
                <p>
                  Tendered:{' '}
                  {peso.format((order.payments.cash_tendered_minor ?? 0) / 100)}
                </p>
                <p>Change: {peso.format(order.payments.change_minor / 100)}</p>
              </>
            ) : (
              <>
                <p>
                  GCash manually confirmed by the cashier; no gateway
                  verification.
                </p>
                {order.payments?.external_reference && (
                  <p>Reference: {order.payments.external_reference}</p>
                )}
              </>
            )}
            {order.notes && <p>Notes: {order.notes}</p>}
            {order.receipt?.footer && (
              <p className="text-center whitespace-pre-line">
                {order.receipt.footer}
              </p>
            )}
          </article>
          <p className="print:hidden">
            Financial status:{' '}
            {order.financial.financial_status?.replaceAll('_', ' ')} · Refunded:{' '}
            {peso.format((order.financial.refunded_minor ?? 0) / 100)}
          </p>
          <RefundHistory key={order.id} access={access} orderId={order.id} />
          {access.role === 'owner' && (
            <section className="space-y-5 print:hidden">
              <h2 className="font-bold">Owner cost snapshot</h2>
              {cost.isPending && <p role="status">Loading cost…</p>}
              {cost.error && <p role="alert">{cost.error.message}</p>}
              {cost.data && <p>Original COGS: {peso.format(cost.data.cogs)}</p>}
              <RefundForm
                key={`refund-${order.id}`}
                access={access}
                orderId={order.id}
                method={order.payments?.method ?? ''}
                remaining={
                  order.total_minor - (order.financial.refunded_minor ?? 0)
                }
              />
              <StockReturnForm
                key={`return-${order.id}`}
                access={access}
                orderId={order.id}
              />
            </section>
          )}
        </>
      )}
    </main>
  );
}
