import type { KitchenOrder } from '../supabase/kitchen';
const time = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  hour: 'numeric',
  minute: '2-digit',
});
export function KitchenOrderCard({ order }: { order: KitchenOrder }) {
  return (
    <article
      className="min-w-0 space-y-4 rounded-lg border border-border bg-surface p-5"
      aria-label={`Order ${order.order_no}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-2xl font-bold">Order {order.order_no}</h2>
        <time dateTime={order.paid_at}>
          {time.format(new Date(order.paid_at))}
        </time>
      </header>
      <p className="capitalize">{order.order_type}</p>
      {order.financial_status !== 'paid' && (
        <p className="rounded-md bg-surface-muted p-2 font-semibold">
          {order.financial_status === 'refunded'
            ? 'Refunded'
            : 'Partially refunded'}{' '}
          — check with cashier
        </p>
      )}
      <ul className="space-y-3">
        {order.items.map((item) => (
          <li key={item.id} className="flex gap-3 border-t border-border pt-3">
            <span className="text-2xl font-bold">{item.quantity}×</span>
            <div className="min-w-0 break-words">
              <p className="text-lg font-semibold">{item.product_name}</p>
              <p>{item.variant_name}</p>
              <p className="text-sm text-muted-foreground">
                {[item.flavor, item.portion_size].filter(Boolean).join(' · ')}
              </p>
            </div>
          </li>
        ))}
      </ul>
      {order.notes && (
        <div className="whitespace-pre-wrap break-words rounded-md bg-surface-muted p-3">
          <p className="font-semibold">Order notes</p>
          {order.notes}
        </div>
      )}
    </article>
  );
}
