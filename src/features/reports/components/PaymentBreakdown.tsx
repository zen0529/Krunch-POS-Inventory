import { peso } from '../utils/reports';
export function PaymentBreakdown({
  payments,
}: {
  payments: { method: 'Cash' | 'GCash'; received: string; refunded: string }[];
}) {
  return (
    <section className="rounded-lg border border-border bg-surface p-5">
      <h2 className="font-semibold">Recorded customer payments</h2>
      {payments.map((payment) => (
        <p key={payment.method} className="mt-3">
          {payment.method}: {peso(payment.received)} received ·{' '}
          {peso(payment.refunded)} refunded
        </p>
      ))}
      <p className="mt-3 text-sm text-muted-foreground">
        GCash is manually confirmed. Supplier payments and refunds are excluded
        here.
      </p>
    </section>
  );
}
