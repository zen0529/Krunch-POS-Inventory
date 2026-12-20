import { useState } from 'react';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { useRefunds } from '../hooks/use-orders';
const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
const date = new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Manila',
});
export function RefundHistory({
  access,
  orderId,
}: {
  access: StoreAccess;
  orderId: string;
}) {
  const [page, setPage] = useState(0);
  const query = useRefunds(access, orderId, page);
  return (
    <section className="space-y-3 print:hidden">
      <h2 className="text-xl font-bold">Refund history</h2>
      {query.isPending && <p role="status">Loading refunds…</p>}
      {query.error && <p role="alert">{query.error.message}</p>}
      {!query.isPending && !query.error && !query.data?.rows.length && (
        <p>No recorded refunds.</p>
      )}
      <ul className="space-y-3">
        {query.data?.rows.map((row) => (
          <li
            className="rounded-lg border border-border bg-surface p-4"
            key={row.id}
          >
            <p>
              {date.format(new Date(row.posted_at))} (Manila) · {row.method} ·{' '}
              {peso.format(row.amount_minor / 100)}
            </p>
            <p>{row.reason}</p>
          </li>
        ))}
      </ul>
      <div className="flex gap-3">
        <Button
          variant="outline"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Previous refunds
        </Button>
        <Button
          variant="outline"
          disabled={(page + 1) * 20 >= (query.data?.total ?? 0)}
          onClick={() => setPage(page + 1)}
        >
          Next refunds
        </Button>
      </div>
    </section>
  );
}
