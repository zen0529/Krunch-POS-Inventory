import { useState } from 'react';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import {
  useSupplierPayments,
  usePurchaseReturns,
} from '../hooks/use-purchases';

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
export function PurchaseHistory({
  access,
  purchaseId,
}: {
  access: StoreAccess;
  purchaseId: string;
}) {
  const [paymentPage, setPaymentPage] = useState(0);
  const [returnPage, setReturnPage] = useState(0);
  const payments = useSupplierPayments(access, purchaseId, paymentPage);
  const returns = usePurchaseReturns(access, purchaseId, returnPage);
  return (
    <>
      <section className="space-y-3 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-lg font-semibold">Supplier payment history</h2>
        {payments.isFetching && (
          <p role="status">Refreshing supplier payments…</p>
        )}
        {payments.error && (
          <>
            <p role="alert">{payments.error.message}</p>
            <Button onClick={() => void payments.refetch()}>
              Retry payments
            </Button>
          </>
        )}
        {payments.data && !payments.data.rows.length && (
          <p>No supplier money movements recorded.</p>
        )}
        {payments.data?.rows.map((payment) => (
          <div
            key={payment.id}
            className="flex flex-wrap justify-between gap-3 border-t border-border py-3"
          >
            <div>
              <p className="font-semibold">
                {payment.kind === 'payment'
                  ? 'Paid to supplier'
                  : 'Refund received'}{' '}
                · {payment.method}
              </p>
              <p className="text-sm text-muted-foreground">
                {date.format(new Date(payment.posted_at))} · {payment.reason} ·{' '}
                {payment.reference}
              </p>
            </div>
            <span>{peso.format(payment.amount_minor / 100)}</span>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={!paymentPage || payments.isFetching}
            onClick={() => setPaymentPage(paymentPage - 1)}
          >
            Previous payments
          </Button>
          <span>Page {paymentPage + 1}</span>
          <Button
            variant="outline"
            disabled={
              payments.isFetching ||
              !payments.data ||
              (paymentPage + 1) * 20 >= payments.data.total
            }
            onClick={() => setPaymentPage(paymentPage + 1)}
          >
            Next payments
          </Button>
        </div>
      </section>
      <section className="space-y-3 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-lg font-semibold">Purchase returns</h2>
        {returns.isFetching && <p role="status">Refreshing returns…</p>}
        {returns.error && (
          <>
            <p role="alert">{returns.error.message}</p>
            <Button onClick={() => void returns.refetch()}>
              Retry returns
            </Button>
          </>
        )}
        {returns.data && !returns.data.rows.length && (
          <p>No returns recorded.</p>
        )}
        {returns.data?.rows.map((returned) => (
          <div
            key={returned.id}
            className="space-y-1 border-t border-border py-3"
          >
            <p className="font-semibold">
              {returned.purchase_items.inventory_items.name} ·{' '}
              {returned.base_qty}{' '}
              {returned.purchase_items.inventory_items.base_unit}
            </p>
            <p>
              Supplier credit:{' '}
              {peso.format(returned.supplier_credit_minor / 100)} · Stock value
              removed: {peso.format(returned.stock_value)} · Valuation gain /
              loss: {peso.format(returned.valuation_variance)}
            </p>
            <p className="text-sm text-muted-foreground">
              {date.format(new Date(returned.posted_at))} · {returned.reason}
            </p>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            disabled={!returnPage || returns.isFetching}
            onClick={() => setReturnPage(returnPage - 1)}
          >
            Previous returns
          </Button>
          <span>Page {returnPage + 1}</span>
          <Button
            variant="outline"
            disabled={
              returns.isFetching ||
              !returns.data ||
              (returnPage + 1) * 20 >= returns.data.total
            }
            onClick={() => setReturnPage(returnPage + 1)}
          >
            Next returns
          </Button>
        </div>
      </section>
    </>
  );
}
